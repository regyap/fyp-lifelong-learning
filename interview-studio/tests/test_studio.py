import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agents import clean, run_turn, validated_review
from pose import measurements

class StudioTests(unittest.TestCase):
    def test_candidate_demo(self):
        response = run_turn({"message":"I used Python in my project.", "evidence":"I used Python in my project."})
        self.assertEqual(response["review"][0]["status"], "text_match")
        self.assertIn("no independent", response["notice"])
        self.assertTrue(response["reply"])
    def test_without_evidence(self):
        self.assertEqual(run_turn({"message":"I built an API"})["review"][0]["status"], "not_checked")
    def test_reverse_role(self):
        response = run_turn({"mode":"interviewer","message":"What project did you build?"})
        self.assertIn("fictional",response["reply"])
        self.assertIn("PostgreSQL",response["reply"])
    def test_external_consent(self):
        with self.assertRaises(ValueError):
            clean({"message":"Test","engine":"astra"})
    def test_invalid_mode(self):
        with self.assertRaises(ValueError):
            clean({"message":"Test","mode":"unknown"})
    def test_fabricated_quotes_rejected(self):
        out = validated_review([{"claim":"I built an API","source_quote":"Invented quote","question":"Clarify?"}],
                               "I built an API","Source: database")
        self.assertEqual(out[0]["source_quote"],"")
        self.assertEqual(out[0]["status"],"needs_clarification")
    def test_pose_missing(self):
        self.assertEqual(measurements([],640,480)["status"], "unavailable")
    def test_pose_visible(self):
        points = [[0,0,0] for _ in range(17)]
        points[5],points[6]=[100,100,.9],[200,100,.9]
        self.assertEqual(measurements(points,640,480)["shoulder_angle_deg"],0.0)
    def test_pose_low_confidence(self):
        points = [[0,0,0] for _ in range(17)]
        points[5],points[6]=[100,100,.9],[200,100,.1]
        self.assertEqual(measurements(points,640,480)["status"], "limited")
    def test_astra_mock_agent_roles(self):
        replies = ["What was your contribution?", '[{"claim":"Python API","source_quote":"Python API","question":"Can you show a test?"}]',
                   "Give a specific example."]
        # Mock based on role prompt rather than thread scheduling.
        def fake(prompt,data):
            if "Evidence-review" in prompt: return replies[1]
            if "Answer-coaching" in prompt: return replies[2]
            return replies[0]
        with patch("agents.call_model",side_effect=fake) as agent:
            result = run_turn({"engine":"astra","consent":True,"message":"Python API","evidence":"Python API"})
        self.assertEqual(agent.call_count,3)
        self.assertEqual(result["review"][0]["status"],"text_match")

if __name__ == "__main__":
    unittest.main()
