from app.worker import run_once
from pasin_ml import labels

from .conftest import auth, files, png

API = "/api/v1"


def _consent(client, who="alicia", body=True, face=True):
    r = client.post(f"{API}/consent", json={"body_photo": body, "face_photo": face, "research": False}, headers=auth(who))
    assert r.status_code == 200, r.text


def _profile(client, who="alicia"):
    r = client.post(f"{API}/body/analyze", files=files(body_image=png(size=(600, 1000)), face_image=png((200, 150, 120))),
                    data={"height_cm": "160"}, headers=auth(who))
    assert r.status_code == 200, r.text
    return r.json()


def _add(client, who, category, color):
    """Unggah pakaian lalu paksa kategorinya lewat PATCH (stub AI memilih acak)."""
    r = client.post(f"{API}/wardrobe/scan", files=files(image=png(color)), data={"source": "wardrobe"}, headers=auth(who))
    assert r.status_code == 200, r.text
    item = r.json()
    r = client.patch(f"{API}/wardrobe/{item['id']}", json={"category": category}, headers=auth(who))
    assert r.status_code == 200, r.text
    return r.json()


# ------------------------------------------------------------------ dasar
def test_health(client):
    r = client.get(f"{API}/health")
    assert r.status_code == 200
    assert r.json()["store"] == "memory"


def test_requires_auth(client):
    r = client.get(f"{API}/wardrobe")
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "unauthorized", "message": "Sesi berakhir, silakan masuk lagi."}}


def test_error_format_on_validation(client):
    r = client.post(f"{API}/consent", json={"body_photo": "bukan"}, headers=auth())
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "invalid_request"


# ------------------------------------------------------------------ consent & profil
def test_body_analyze_needs_consent(client):
    r = client.post(f"{API}/body/analyze", files=files(body_image=png(), face_image=png()),
                    data={"height_cm": "160"}, headers=auth())
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "consent_required"


def test_body_analyze_and_profile(client, store):
    _consent(client)
    p = _profile(client)
    assert p["body_shape"] in labels.BODY_SHAPE
    assert p["undertone"] in labels.UNDERTONE
    assert "/dev-files/" in p["body_photo_url"]
    path = p["body_photo_url"].split("/dev-files/", 1)[1]
    assert client.get(f"/dev-files/{path}").headers["content-type"] == "image/jpeg"
    assert client.get(f"{API}/body/profile", headers=auth()).json()["id"] == p["id"]


def test_height_validation(client):
    _consent(client)
    r = client.post(f"{API}/body/analyze", files=files(body_image=png(), face_image=png()),
                    data={"height_cm": "90"}, headers=auth())
    assert r.status_code == 422


def test_retake_on_small_photo(client):
    _consent(client)
    r = client.post(f"{API}/body/analyze", files=files(body_image=png(size=(100, 150)), face_image=png()),
                    data={"height_cm": "160"}, headers=auth())
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "retake_photo"


def test_reanalyze_replaces_old_photos(client, store):
    _consent(client)
    _profile(client)
    _profile(client)
    body_files = [p for p in store.files if "/body/" in p]
    assert len(body_files) == 1


# ------------------------------------------------------------------ lemari
def test_scan_and_list(client):
    r = client.post(f"{API}/wardrobe/scan", files=files(image=png()), headers=auth())
    assert r.status_code == 200, r.text
    item = r.json()
    assert item["category"] in labels.CATEGORY
    assert item["colors"] and item["anchors"]["shoulder_l"]
    assert item["image_no_bg_url"]
    assert len(client.get(f"{API}/wardrobe", headers=auth()).json()) == 1


def test_bad_file(client):
    r = client.post(f"{API}/wardrobe/scan", files={"image": ("x.txt", b"halo", "text/plain")}, headers=auth())
    assert r.status_code == 415
    assert r.json()["error"]["code"] == "unsupported_format"


def test_patch_rejects_unknown_label(client):
    item = client.post(f"{API}/wardrobe/scan", files=files(image=png()), headers=auth()).json()
    r = client.patch(f"{API}/wardrobe/{item['id']}", json={"category": "jas_hujan"}, headers=auth())
    assert r.status_code == 422


def test_patch_bottom_clears_neckline(client):
    item = _add(client, "alicia", "rok", (10, 10, 10))
    assert item["neckline"] is None and item["corrected"] is True


def test_product_import_crop(client):
    r = client.post(f"{API}/product/import", files=files(image=png(size=(800, 800))),
                    data={"crop_x": "0.2", "crop_y": "0.2", "crop_w": "0.5", "crop_h": "0.5"}, headers=auth())
    assert r.status_code == 200, r.text
    assert r.json()["source"] == "ecommerce"


def test_users_are_isolated(client):
    item = client.post(f"{API}/wardrobe/scan", files=files(image=png()), headers=auth("alicia")).json()
    assert client.get(f"{API}/wardrobe/{item['id']}", headers=auth("rey")).status_code == 404
    assert client.delete(f"{API}/wardrobe/{item['id']}", headers=auth("rey")).status_code == 404
    assert client.get(f"{API}/wardrobe", headers=auth("rey")).json() == []


def test_delete_item_removes_files_and_outfits(client, store):
    _consent(client)
    _profile(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    _add(client, "alicia", "celana_panjang", (20, 20, 20))
    client.get(f"{API}/recommend/outfits", headers=auth())
    assert store.select("outfits")
    assert client.delete(f"{API}/wardrobe/{top['id']}", headers=auth()).json() == {"ok": True}
    assert store.select("outfits") == []
    assert not [p for p in store.files if top["id"] in p]


# ------------------------------------------------------------------ rekomendasi
def test_recommend_requires_profile(client):
    r = client.get(f"{API}/recommend/outfits", headers=auth())
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "profile_required"


def test_recommend_and_score(client):
    _consent(client)
    _profile(client)
    t1 = _add(client, "alicia", "kemeja", (240, 240, 230))
    _add(client, "alicia", "kaos", (200, 30, 30))
    b1 = _add(client, "alicia", "celana_panjang", (20, 20, 60))
    _add(client, "alicia", "terusan", (120, 60, 160))

    outs = client.get(f"{API}/recommend/outfits?limit=5", headers=auth()).json()
    assert len(outs) == 3  # 2 atasan x 1 bawahan + 1 terusan
    assert outs == sorted(outs, key=lambda o: o["score"], reverse=True)
    for o in outs:
        assert 0 <= o["score"] <= 100 and o["reasons"]
        assert set(o["components"]) == {"body", "undertone", "color"}

    r = client.post(f"{API}/recommend/score", json={"top_id": t1["id"], "bottom_id": b1["id"]}, headers=auth())
    assert r.status_code == 200 and r.json()["bottom"]["id"] == b1["id"]

    r = client.post(f"{API}/recommend/score", json={"top_id": b1["id"], "bottom_id": t1["id"]}, headers=auth())
    assert r.status_code == 422 and r.json()["error"]["code"] == "wrong_category"


# ------------------------------------------------------------------ try-on
def test_tryon_flow_with_worker(client, store):
    _consent(client)
    _profile(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))

    r = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth())
    assert r.status_code == 202, r.text
    job = r.json()
    assert job["status"] == "queued" and job["result_url"] is None

    assert run_once(store) is True
    done = client.get(f"{API}/tryon/{job['job_id']}", headers=auth()).json()
    assert done["status"] == "done", done
    assert done["result_url"] and done["duration_s"] is not None


def test_tryon_with_webcam_frame_and_limits(client, store):
    _consent(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    for _ in range(3):
        r = client.post(f"{API}/tryon", data={"clothes_id": top["id"]},
                        files=files(person_photo=png(size=(600, 1000))), headers=auth())
        assert r.status_code == 202, r.text
    r = client.post(f"{API}/tryon", data={"clothes_id": top["id"]},
                    files=files(person_photo=png(size=(600, 1000))), headers=auth())
    assert r.status_code == 429 and r.json()["error"]["code"] == "too_many_jobs"


def test_tryon_needs_consent(client):
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    r = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth())
    assert r.status_code == 403


def test_prerender_queue_and_priority(client, store):
    _consent(client)
    _profile(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    _add(client, "alicia", "kemeja", (240, 240, 230))
    _add(client, "alicia", "celana_panjang", (20, 20, 60))

    outs = client.get(f"{API}/recommend/outfits", headers=auth()).json()
    pre = store.select("tryon_history", {"trigger": "prerender"})
    assert len(pre) == 2
    client.get(f"{API}/recommend/outfits", headers=auth())  # tidak dobel
    assert len(store.select("tryon_history", {"trigger": "prerender"})) == 2

    user_job = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth()).json()
    claimed = store.claim_tryon_job()
    assert claimed["id"] == user_job["job_id"]  # job pengguna didahulukan

    store.update("tryon_history", {"id": claimed["id"]}, {"status": "queued"})
    while run_once(store):
        pass
    outs = client.get(f"{API}/recommend/outfits", headers=auth()).json()
    assert all(o["tryon"] and o["tryon"]["status"] == "done" for o in outs)
    by_outfit = client.get(f"{API}/tryon?outfit_id={outs[0]['id']}", headers=auth()).json()
    assert by_outfit and by_outfit[0]["outfit_id"] == outs[0]["id"]


def test_worker_marks_failed_job(client, store):
    _consent(client)
    _profile(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    job = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth()).json()
    store.files.clear()  # foto hilang -> job harus gagal, bukan worker crash
    run_once(store)
    got = client.get(f"{API}/tryon/{job['job_id']}", headers=auth()).json()
    assert got["status"] == "failed" and got["error"]


# ------------------------------------------------------------------ feedback & hapus data
def test_feedback(client, store):
    _consent(client)
    _profile(client)
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    job = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth()).json()
    ok = client.post(f"{API}/feedback", json={"tryon_id": job["job_id"], "detail": 4, "color": 5, "natural": 3}, headers=auth())
    assert ok.status_code == 200, ok.text
    bad = client.post(f"{API}/feedback", json={"tryon_id": job["job_id"], "detail": 9}, headers=auth())
    assert bad.status_code == 422
    none = client.post(f"{API}/feedback", json={"detail": 3}, headers=auth())
    assert none.status_code == 422


def test_delete_me_removes_everything(client, store):
    _consent(client)
    _profile(client)
    _add(client, "alicia", "kaos", (200, 30, 30))
    _add(client, "alicia", "rok", (20, 20, 20))
    client.get(f"{API}/recommend/outfits", headers=auth())
    while run_once(store):
        pass
    # data pengguna lain harus tetap ada
    client.post(f"{API}/wardrobe/scan", files=files(image=png()), headers=auth("rey"))

    assert client.delete(f"{API}/me", headers=auth()).json() == {"ok": True}
    alicia = client.get(f"{API}/wardrobe", headers=auth())  # token dev tetap bisa dipakai, tapi data kosong
    assert alicia.json() == []
    for t in ("consents", "body_profiles", "clothes", "outfits", "tryon_history", "feedback"):
        assert all(r["user_id"] != _uid("alicia") for r in store.select(t)), t
    assert not [p for p in store.files if p.startswith(_uid("alicia"))]
    assert len(client.get(f"{API}/wardrobe", headers=auth("rey")).json()) == 1
    assert store.deleted_users == [_uid("alicia")]


def _uid(name):
    import uuid
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"dev-{name}"))


def test_clothing_name_and_rename_not_marked_corrected(client):
    item = client.post(f"{API}/wardrobe/scan", files=files(image=png()), data={"name": "Kemeja Kantor"},
                       headers=auth()).json()
    assert item["name"] == "Kemeja Kantor"
    r = client.patch(f"{API}/wardrobe/{item['id']}", json={"name": "Kemeja Biru"}, headers=auth())
    assert r.status_code == 200 and r.json()["name"] == "Kemeja Biru"
    assert r.json()["corrected"] is False


def test_blank_image_rejected(client):
    import io
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGBA", (300, 150), (0, 0, 0, 0)).save(buf, "PNG")
    r = client.post(f"{API}/wardrobe/scan", headers=auth(),
                    files={"image": ("atasan.png", buf.getvalue(), "image/png")})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "blank_image"


def test_worker_rejects_other_users_photo(client, store):
    """Baris job yang diubah langsung (Data API) tidak boleh membaca foto pengguna lain."""
    _consent(client)
    _profile(client)
    _consent(client, "budi")
    victim = _profile(client, "budi")
    top = _add(client, "alicia", "kaos", (200, 30, 30))
    job = client.post(f"{API}/tryon", data={"clothes_id": top["id"]}, headers=auth()).json()
    budi_photo = store.select("body_profiles", {"id": victim["id"]})[0]["body_photo_path"]
    store.update("tryon_history", {"id": job["job_id"]}, {"person_path": budi_photo})
    run_once(store)
    got = client.get(f"{API}/tryon/{job['job_id']}", headers=auth()).json()
    assert got["status"] == "failed" and "bukan milik" in got["error"]


def test_huge_image_is_downscaled(client):
    _consent(client)
    r = client.post(f"{API}/wardrobe/scan", files=files(image=png((90, 120, 200), size=(3000, 2600))),
                    data={"source": "wardrobe"}, headers=auth())
    assert r.status_code == 200, r.text
