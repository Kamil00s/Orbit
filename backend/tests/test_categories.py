import pytest
from fastapi.testclient import TestClient

UNIVERSITY = {"name": "University", "color": "blue"}


def add_category(client: TestClient) -> int:
    category_id: int = client.post("/api/categories", json=UNIVERSITY).json()["id"]
    return category_id


def test_no_categories_at_the_beginning(client: TestClient) -> None:
    assert client.get("/api/categories").json() == []


def test_categories_are_sorted_by_name(client: TestClient) -> None:
    for name in ("Work", "Home"):
        client.post("/api/categories", json={"name": name, "color": "green"})

    names = [category["name"] for category in client.get("/api/categories").json()]

    assert names == ["Home", "Work"]


@pytest.mark.parametrize("color", ["purple", "#12ab9f"])
def test_color_can_be_preset_or_custom(client: TestClient, color: str) -> None:
    response = client.post("/api/categories", json={"name": " x ", "color": color})

    assert response.status_code == 201
    assert response.json()["color"] == color
    assert response.json()["name"] == "x"  # spaces around the name are removed


@pytest.mark.parametrize("color", ["", "rainbow", "#12f", "#12ab9z", "#12ab9f; }", "#12ab9f\n"])
def test_wrong_color_is_rejected(client: TestClient, color: str) -> None:
    response = client.post("/api/categories", json={"name": "x", "color": color})

    assert response.status_code == 422


@pytest.mark.parametrize("name", ["", "   ", "x" * 101])
def test_wrong_name_is_rejected(client: TestClient, name: str) -> None:
    response = client.post("/api/categories", json={"name": name, "color": "blue"})

    assert response.status_code == 422


def test_item_carries_its_category_and_sees_the_change(client: TestClient) -> None:
    category_id = add_category(client)
    item = client.post("/api/items", json={"title": "x", "category_id": category_id}).json()
    unchanged = {"id": category_id, "in_countdown": False}
    assert item["category"] == {**unchanged, **UNIVERSITY}

    changed = {"name": "Studies", "color": "#aabbcc"}
    client.put(f"/api/categories/{category_id}", json=changed)

    [item] = client.get("/api/items/without-hours").json()
    assert item["category"] == {**unchanged, **changed}


def test_item_without_category(client: TestClient) -> None:
    assert client.post("/api/items", json={"title": "x"}).json()["category"] is None


def test_category_of_item_can_be_changed_and_removed(client: TestClient) -> None:
    category_id = add_category(client)
    item_id = client.post("/api/items", json={"title": "x"}).json()["id"]

    data = {"title": "x", "category_id": category_id}
    assert client.put(f"/api/items/{item_id}", json=data).json()["category"]["id"] == category_id
    assert client.put(f"/api/items/{item_id}", json={"title": "x"}).json()["category"] is None


def test_deleting_category_keeps_its_items(client: TestClient) -> None:
    category_id = add_category(client)
    client.post("/api/items", json={"title": "x", "category_id": category_id})

    assert client.delete(f"/api/categories/{category_id}").status_code == 204

    [item] = client.get("/api/items/without-hours").json()
    assert item["title"] == "x"
    assert item["category"] is None


def test_missing_category_is_404(client: TestClient) -> None:
    assert client.put("/api/categories/123", json=UNIVERSITY).status_code == 404
    assert client.delete("/api/categories/123").status_code == 404
    response = client.post("/api/items", json={"title": "x", "category_id": 123})
    assert response.status_code == 404
