"""Padlet-style anonymous display names (Adjective + Noun)."""

from __future__ import annotations

ADJECTIVES = (
    "Amber", "Brave", "Bright", "Calm", "Cheerful", "Clever", "Cosmic", "Cozy",
    "Dapper", "Daring", "Dreamy", "Eager", "Gentle", "Gleaming", "Happy", "Jolly",
    "Lucky", "Merry", "Mighty", "Nimble", "Peppy", "Playful", "Polar", "Quick",
    "Quiet", "Radiant", "Rusty", "Sunny", "Swift", "Tiny", "Velvet", "Witty",
)

NOUNS = (
    "Alpaca", "Badger", "Beaver", "Bluebird", "Cactus", "Chipmunk", "Clover", "Crane",
    "Dolphin", "Dragon", "Falcon", "Fern", "Firefly", "Fox", "Gecko", "Heron",
    "Ibex", "Jaguar", "Koala", "Llama", "Maple", "Narwhal", "Otter", "Owl",
    "Panda", "Penguin", "Puffin", "Quail", "Raven", "Seal", "Sparrow", "Turtle",
)


def _fnv1a(seed: str) -> int:
    value = 2166136261
    for char in seed.encode("utf-8"):
        value ^= char
        value = (value * 16777619) & 0xFFFFFFFF
    return value


def cute_pseudonym(seed: str) -> str:
    """Deterministic adjective+noun alias so one participant stays consistent."""
    value = _fnv1a(seed or "guest")
    adjective = ADJECTIVES[value % len(ADJECTIVES)]
    noun = NOUNS[(value // len(ADJECTIVES)) % len(NOUNS)]
    return f"{adjective} {noun}"
