"""Addresses found while typing. The real search is never called here."""

from typing import Any

import httpx2
import pytest
from fastapi.testclient import TestClient

from app.domain import Place
from app.places import search_places

URL = "https://search.example/api/"


def answer_with(monkeypatch: pytest.MonkeyPatch, status: int = 200, **content: Any) -> None:
    """Every search gets this answer."""

    def fake_get(url: str, **options: Any) -> httpx2.Response:
        return httpx2.Response(status, request=httpx2.Request("GET", url), **content)

    monkeypatch.setattr(httpx2, "get", fake_get)


@pytest.mark.parametrize(
    ("place", "text"),
    [
        (Place(name="Berlin", country="Deutschland"), "Berlin, Deutschland"),
        (Place(street="Main St", housenumber="5", city="Berlin"), "Main St 5, Berlin"),
        (Place(name="Main St", street="Main St", city="Berlin"), "Main St, Berlin"),
        (Place(name="Cafe", street="Main St", housenumber="5"), "Cafe, Main St 5"),
        (Place(housenumber="12", city="Wola", country="Polska"), "Wola 12, Wola, Polska"),
        (Place(), ""),
    ],
)
def test_place_as_text(place: Place, text: str) -> None:
    assert str(place) == text


def test_found_places_without_empty_and_repeated(monkeypatch: pytest.MonkeyPatch) -> None:
    berlin = {"properties": {"name": "Berlin", "osm_id": 1}, "geometry": {}}
    answer_with(monkeypatch, json={"features": [berlin, {"properties": {}}, berlin]})

    assert search_places("berl", URL) == ["Berlin"]


def test_broken_search_gives_no_suggestions(monkeypatch: pytest.MonkeyPatch) -> None:
    answer_with(monkeypatch, status=503)
    assert search_places("berl", URL) == []

    answer_with(monkeypatch, text="<html>")
    assert search_places("berl", URL) == []

    def no_internet(url: str, **options: Any) -> httpx2.Response:
        raise httpx2.ConnectError("no internet")

    monkeypatch.setattr(httpx2, "get", no_internet)
    assert search_places("berl", URL) == []


def test_turned_off_search_asks_nobody(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(httpx2, "get", lambda *_args, **_options: pytest.fail("asked"))

    assert search_places("berl", "") == []


def test_search_through_the_api(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    answer_with(monkeypatch, json={"features": [{"properties": {"name": "Berlin"}}]})

    assert client.post("/api/places/search", json={"text": " berl "}).json() == ["Berlin"]
    assert client.post("/api/places/search", json={"text": " be "}).status_code == 422


def test_search_needs_login(anon_client: TestClient) -> None:
    assert anon_client.post("/api/places/search", json={"text": "berl"}).status_code == 401
