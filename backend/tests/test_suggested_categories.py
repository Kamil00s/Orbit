"""Which category fits a title: in the item window and in quick add."""

import pytest
from fastapi.testclient import TestClient

from app.domain import find_category, suggest_categories

NAMES = {1: "Egzamin", 2: "Siłownia", 3: "Dom", 4: "Praca domowa", 5: "C++"}


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("egzamin z analizy", 1),
        ("Dwa EGZAMINY", 1),
        ("iść na siłownię", 2),
        ("sprzątać dom", 3),
        ("oddać pracę domową", 4),
        ("kolokwium z c++", 5),
        ("naprawić domofon", None),  # a short name must be a whole word
        ("przedegzaminowy stres", None),
        ("zadzwonić", None),
        ("", None),
    ],
)
def test_category_named_in_the_title(title: str, expected: int | None) -> None:
    assert find_category(title, NAMES) == expected


def test_the_longest_name_wins() -> None:
    assert find_category("praca domowa z fizyki", {1: "Praca", 2: "Praca domowa"}) == 2


def test_order_of_suggestions() -> None:
    history = [("Bieganie", 3), ("x", 2), ("y", 2), ("z", 4)]

    # named in the title, then used for this title, then the most used
    assert suggest_categories("bieganie", {**NAMES, 9: "Biegać"}, history) == [9, 3, 2]
    assert suggest_categories("egzamin", NAMES, [("Egzamin", 3), ("x", 2)]) == [1, 3, 2]
    assert suggest_categories("", NAMES, history) == [2, 3, 4]


def test_nothing_to_suggest() -> None:
    assert suggest_categories("Bieganie", {}, []) == []


# --- API ---


def add_category(client: TestClient, name: str) -> int:
    response = client.post("/api/categories", json={"name": name, "color": "blue"})
    return int(response.json()["id"])


def suggested(client: TestClient, title: str) -> list[str]:
    response = client.get("/api/categories/suggested", params={"title": title})
    assert response.status_code == 200, response.text
    return [category["name"] for category in response.json()]


def test_suggestions_come_from_my_items_only(
    client: TestClient, friend_client: TestClient
) -> None:
    sport = add_category(client, "Sport")
    add_category(client, "Exam")
    client.post("/api/items", json={"title": "Run", "category_id": sport})
    client.post("/api/items", json={"title": "No category"})

    assert suggested(client, " run ") == ["Sport"]
    assert suggested(client, "Exam in maths") == ["Exam", "Sport"]
    assert suggested(friend_client, "Run") == []


def test_quick_add_sets_the_category(client: TestClient, friend_client: TestClient) -> None:
    exam = add_category(client, "Egzamin")

    def category_for(person: TestClient, text: str) -> int | None:
        draft = person.post("/api/items/quick-add", json={"text": text}).json()
        return draft["category_id"]  # type: ignore[no-any-return]

    assert category_for(client, "egzamin z analizy 12 lutego 9:00") == exam
    assert category_for(client, "nauka do egzaminu jutro") == exam
    assert category_for(client, "zadzwonić") is None
    assert category_for(friend_client, "egzamin z analizy") is None  # someone else's category
