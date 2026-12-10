import json
import uuid
from unittest.mock import MagicMock, patch
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient
from Login.models import ChatHistory, ChatWindow


class ConversationFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="testuser", password="password123")
        self.client.force_authenticate(user=self.user)
        self.window_id = str(uuid.uuid4())

    @patch("ChatBot.views.requests.post")
    def test_non_incognito_stream_true_saves_history_and_sends_context(self, mock_post):
        # Turn 1: streaming response
        mock_resp_1 = MagicMock()
        mock_resp_1.status_code = 200
        mock_resp_1.iter_content.return_value = [
            b"data: Hello\n\n",
            b"data:  world\n\n",
        ]
        mock_resp_1.__enter__.return_value = mock_resp_1
        mock_resp_1.__exit__.return_value = False
        mock_post.return_value = mock_resp_1

        resp1 = self.client.post(
            "/ask_chatbot",
            {
                "user_prompt": "Hi there",
                "stream": True,
                "model": "llama3.2",
                "chat_window_id": self.window_id,
            },
            format="json",
        )
        self.assertEqual(resp1.status_code, 200)
        chunks = b"".join(resp1.streaming_content).decode("utf-8")
        self.assertIn('"answer": "Hello"', chunks)
        self.assertIn('"answer": " world"', chunks)

        # Verify ChatWindow and ChatHistory saved
        window = ChatWindow.objects.get(user=self.user, chat_window_id=self.window_id)
        self.assertEqual(window.chat_window_title, "Hi there")
        history = ChatHistory.objects.filter(user=self.user, chat_window=window)
        self.assertEqual(history.count(), 1)
        self.assertEqual(history.first().llm_response, "Hello world")

        # Turn 2: stream=False should include previous messages for context
        mock_resp_2 = MagicMock()
        mock_resp_2.status_code = 200
        mock_resp_2.json.return_value = {"answer": "You said Hi there."}
        mock_post.return_value = mock_resp_2

        resp2 = self.client.post(
            "/ask_chatbot",
            {
                "user_prompt": "What did I say?",
                "stream": False,
                "model": "llama3.2",
                "chat_window_id": self.window_id,
            },
            format="json",
        )
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(resp2.json()["answer"], "You said Hi there.")

        # Verify /talk_model received full conversation history
        _, kwargs = mock_post.call_args
        sent_payload = kwargs["json"]
        self.assertEqual(sent_payload["stream"], False)
        self.assertEqual(
            sent_payload["messages"],
            [
                {"role": "user", "content": "Hi there"},
                {"role": "assistant", "content": "Hello world"},
                {"role": "user", "content": "What did I say?"},
            ],
        )
        self.assertEqual(ChatHistory.objects.filter(user=self.user, chat_window=window).count(), 2)

    @patch("ChatBot.views.requests.post")
    def test_incognito_does_not_save_history(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"answer": "Secret answer"}
        mock_post.return_value = mock_resp

        resp = self.client.post(
            "/ask_chatbot_incognito",
            {"user_prompt": "Secret", "stream": False, "model": "llama3.2"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["answer"], "Secret answer")
        self.assertEqual(ChatWindow.objects.count(), 0)
        self.assertEqual(ChatHistory.objects.count(), 0)
