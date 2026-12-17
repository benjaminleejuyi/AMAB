import os
import unittest
from unittest.mock import patch

os.environ.setdefault("TABLE_NAME", "test")
os.environ.setdefault("USER_POOL_ID", "test")
os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-1")
os.environ.setdefault("AWS_ACCESS_KEY_ID", "testing")
os.environ.setdefault("AWS_SECRET_ACCESS_KEY", "testing")

import app  # noqa: E402


class CastVoteModeTests(unittest.TestCase):
    def test_rejects_downvote_when_board_is_upvote_only(self) -> None:
        with patch.object(app, "_get_board", return_value={"votingMode": "UPVOTE"}):
            with self.assertRaisesRegex(PermissionError, "That vote is not enabled"):
                app.cast_vote({"input": {"boardId": "board", "questionId": "q1", "value": -1}}, "participant")

    def test_rejects_downvote_when_board_is_likes_only(self) -> None:
        with patch.object(app, "_get_board", return_value={"votingMode": "LIKES"}):
            with self.assertRaisesRegex(PermissionError, "That vote is not enabled"):
                app.cast_vote({"input": {"boardId": "board", "questionId": "q1", "value": -1}}, "participant")

    def test_rejects_any_vote_when_voting_disabled(self) -> None:
        with patch.object(app, "_get_board", return_value={"votingMode": "NONE"}):
            with self.assertRaisesRegex(PermissionError, "That vote is not enabled"):
                app.cast_vote({"input": {"boardId": "board", "questionId": "q1", "value": 1}}, "participant")


if __name__ == "__main__":
    unittest.main()
