"""Finding addresses and cities while someone types a location.

Uses Photon, a public search over OpenStreetMap. It is only a help: when it doesn't answer or
is turned off, there are no suggestions and the field still takes any text.
"""

import logging

import httpx2
from pydantic import BaseModel, ValidationError

from app.domain import Place

logger = logging.getLogger(__name__)


class Feature(BaseModel):
    properties: Place


class PhotonAnswer(BaseModel):
    """The part of the answer that we need; Pydantic ignores the rest (like coordinates)."""

    features: list[Feature]


def search_places(text: str, url: str) -> list[str]:
    if url == "":
        return []  # turned off in .env
    try:
        response = httpx2.get(url, params={"q": text, "limit": 5}, timeout=3)
        response.raise_for_status()  # an error status becomes an exception
        answer = PhotonAnswer.model_validate_json(response.content)
    except (httpx2.HTTPError, ValidationError) as error:
        # Only the kind of the error: its full text contains the address that someone typed
        logger.warning("Address search failed: %s", type(error).__name__)
        return []
    labels = [str(feature.properties) for feature in answer.features]
    return list(dict.fromkeys(label for label in labels if label != ""))  # without repetitions
