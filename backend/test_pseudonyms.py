import unittest

from pseudonyms import cute_pseudonym


class PseudonymTests(unittest.TestCase):
    def test_stable_adjective_noun(self) -> None:
        self.assertRegex(cute_pseudonym("participant-123"), r"^[A-Z][a-z]+ [A-Z][a-z]+$")
        self.assertEqual(cute_pseudonym("participant-123"), cute_pseudonym("participant-123"))
        self.assertNotEqual(cute_pseudonym("participant-123"), cute_pseudonym("participant-999"))

    def test_matches_frontend_fixture(self) -> None:
        # Keep in sync with src/pseudonym.ts / vitest expectations.
        self.assertEqual(cute_pseudonym("participant-123"), "Quick Fern")
        self.assertEqual(cute_pseudonym("abc123"), "Clever Ibex")
        self.assertFalse(cute_pseudonym("abc123").startswith("Guest "))


if __name__ == "__main__":
    unittest.main()
