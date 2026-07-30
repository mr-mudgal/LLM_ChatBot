import os
import json
import requests
import traceback
import subprocess
from datetime import datetime
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from presidio_analyzer import AnalyzerEngine
from django.http import StreamingHttpResponse
from presidio_anonymizer import AnonymizerEngine
from Login.models import ChatHistory, ChatWindow
from rest_framework.permissions import IsAuthenticated


analyzer = AnalyzerEngine()
anonymizer = AnonymizerEngine()


class OllamaModelsView(APIView):
	def get(self, request):
		try:
			# Get list of models from ollama terminal
			result = subprocess.run(['ollama', 'list'], capture_output=True, text=True, check=True)
			models = []
			lines = result.stdout.strip().split('\n')
			# Skip the header line
			for line in lines[1:]:
				if line.strip():
					# The model name is the first column
					model_name = line.split()[0]
					display_name = model_name.split(":")[0].title()
					models.append({
						"raw_name": model_name,
						"display_name": display_name
					})
			return Response({"models": models}, status=status.HTTP_200_OK)
		except FileNotFoundError:
			return Response({"error": "Ollama CLI not found on server"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
		except subprocess.CalledProcessError as e:
			return Response({"error": f"Ollama command failed: {e}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def generate_answer_stream(model, prompt, user=None, original_prompt=None, chat_window_id=None):
	flask_app_url = "http://127.0.0.1:6901/ask_model"
	full_response_text = ""
	try:
		with requests.post(flask_app_url, json={"model": model, "prompt": prompt, "stream": True}, stream=True) as r:
			if r.status_code != 200:
				error_payload = json.dumps({"error": f"Error from Flask: {r.status_code}"})
				yield f"data: {error_payload}\n\n"
				return

			# We use iter_content instead of iter_lines because the Flask app streams
			# raw text tokens that may contain literal \n characters.
			# iter_lines would incorrectly split the string on those newlines.
			for chunk in r.iter_content(chunk_size=None):
				if chunk:
					chunk_str = chunk.decode("utf-8")

					# The flask app sends "data: <token>\n\n". We extract just the <token>.
					if chunk_str.startswith("data: ") and chunk_str.endswith("\n\n"):
						token = chunk_str[6:-2]
					else:
						# Fallback just in case
						token = chunk_str.replace("data: ", "").replace("\n\n", "")

					full_response_text += token
					# Safely wrap it in JSON so literal \n and markdown characters don't break the frontend's SSE parser
					if "context" in token:
						continue

					payload = json.dumps({"answer": token})

					yield f"data: {payload}\n\n"

	except Exception as e:
		error_payload = json.dumps({"error": str(e)})
		yield f"data: {error_payload}\n\n"


def generate_answer_talk_stream(model, prompt, user=None, original_prompt=None, chat_window_id=None):
	flask_app_url = "http://127.0.0.1:6901/talk_model"
	full_response_text = ""
	extracted_context = ""
	try:
		if user and chat_window_id:
			chat_window, created = ChatWindow.objects.get_or_create(
				user=user,
				chat_window_id=chat_window_id
			)
			if created and original_prompt:
				chat_window.chat_window_title = original_prompt[:30]
				chat_window.save()

		with requests.post(flask_app_url, json={"model": model, "prompt": prompt, "stream": True}, stream=True) as r:
			if r.status_code != 200:
				error_payload = json.dumps({"error": f"Error from Flask: {r.status_code}"})
				yield f"data: {error_payload}\n\n"
				return

			# We use iter_content instead of iter_lines because the Flask app streams
			# raw text tokens that may contain literal \n characters.
			# iter_lines would incorrectly split the string on those newlines.
			for chunk in r.iter_content(chunk_size=None):
				if chunk:
					chunk_str = chunk.decode("utf-8")

					# The flask app sends "data: <token>\n\n". We extract just the <token>.
					if chunk_str.startswith("data: ") and chunk_str.endswith("\n\n"):
						token = chunk_str[6:-2]
					else:
						# Fallback just in case
						token = chunk_str.replace("data: ", "").replace("\n\n", "")

					full_response_text += token
					# Safely wrap it in JSON so literal \n and markdown characters don't break the frontend's SSE parser
					payload = json.dumps({"answer": token})

					if 'context:' in payload:
						payload, context = payload.split("context:")
						extracted_context = context

					yield f"data: {payload}\n\n"

		# After stream completes, save history if user is provided
		if user and original_prompt:
			chat_window = ChatWindow.objects.filter(chat_window_id=chat_window_id).first()

			ChatHistory.objects.create(
				user=user,
				chat_window=chat_window,
				user_prompt=original_prompt,
				llm_response=full_response_text.split("context")[0],
				model_used=model
			)

			if chat_window:
				if extracted_context:
					# Clean up the trailing '"}' from json.dumps if present
					cleaned_context = extracted_context.strip().rstrip('"}')
					if chat_window.context:
						chat_window.context = f"{chat_window.context};{cleaned_context}"
					else:
						chat_window.context = cleaned_context
				chat_window.save()

	except Exception as e:
		error_payload = json.dumps({"error": str(e)})
		yield f"data: {error_payload}\n\n"




class ConversationView(APIView):
	permission_classes = [IsAuthenticated]

	def post(self, request):
		try:
			user_prompt = request.data.get('user_prompt', '')
			stream_param = request.data.get('stream', True)
			model = request.data.get('model', 'llama3.2')

			# If chat_window_id is not provided, we can either generate one on the frontend
			# or generate it here. The frontend currently doesn't send it.
			# Let's see if it was passed, otherwise the model will create a new UUID.
			chat_window_id = request.data.get('chat_window_id')

			if not user_prompt:
				return Response({"error": "prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

			# Anonymize the user prompt to prevent leaking PII
			anon_user_prompt = analyzer.analyze(text=user_prompt, language='en')
			user_prompt_anonymized = anonymizer.anonymize(text=user_prompt, analyzer_results=anon_user_prompt)

			if stream_param:
				# Stream tokens directly from the Flask app
				return StreamingHttpResponse(
					generate_answer_stream(model, user_prompt_anonymized.text, request.user, user_prompt, chat_window_id),
					content_type='text/event-stream'
				)
			else:
				# Non-streaming: Call Flask with stream=False
				flask_app_url = "http://127.0.0.1:6901/talk_model"
				r = requests.post(flask_app_url, json={"model": model, "messages": user_prompt_anonymized.text, "stream": False})

				if r.status_code != 200:
					return Response({"error": f"Error from Flask: {r.status_code}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

				try:
					data = r.json()
					full_response = data.get("answer", r.text)
					new_context = data.get("context", "")
				except json.JSONDecodeError:
					full_response = r.text
					new_context = ""

				# Ensure ChatWindow exists and update context
				chat_window = None
				if chat_window_id:
					chat_window, created = ChatWindow.objects.get_or_create(
						user=request.user,
						chat_window_id=chat_window_id
					)
					if created:
						chat_window.chat_window_title = user_prompt[:30]

					if new_context:
						if isinstance(new_context, list):
							new_context = json.dumps(new_context)
						if chat_window.context:
							chat_window.context = f"{chat_window.context};{new_context}"
						else:
							chat_window.context = str(new_context)
					chat_window.save()

				# Save to ChatHistory
				ChatHistory.objects.create(
					user=request.user,
					chat_window=chat_window,
					user_prompt=user_prompt,
					llm_response=full_response,
					model_used=model
				)

				return Response({"answer": full_response, "context": data.get("context", "")}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ChatWindowListView(APIView):
	permission_classes = [IsAuthenticated]

	def get(self, request):
		try:
			windows = ChatWindow.objects.filter(user=request.user).order_by('-created_at')
			data = []
			for w in windows:
				data.append({
					"chat_window_id": str(w.chat_window_id),
					"chat_window_title": w.chat_window_title,
					"created_at": w.created_at.isoformat()
				})
			return Response({"windows": data}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

	def delete(self, request):
		"""Delete all chat windows and messages for the user."""
		try:
			ChatWindow.objects.filter(user=request.user).delete()
			ChatHistory.objects.filter(user=request.user).delete()
			return Response({"message": "All chat history deleted"}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ChatWindowDetailView(APIView):
	permission_classes = [IsAuthenticated]

	def patch(self, request, chat_window_id):
		"""Rename a chat window."""
		try:
			title = request.data.get('chat_window_title')
			if not title:
				return Response({"error": "Title is required"}, status=status.HTTP_400_BAD_REQUEST)

			window = ChatWindow.objects.get(user=request.user, chat_window_id=chat_window_id)
			window.chat_window_title = title
			window.save()
			return Response({"message": "Renamed successfully"}, status=status.HTTP_200_OK)
		except ChatWindow.DoesNotExist:
			return Response({"error": "Chat window not found"}, status=status.HTTP_404_NOT_FOUND)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

	def delete(self, request, chat_window_id):
		"""Delete a specific chat window. CASCADE handles messages."""
		try:
			ChatWindow.objects.filter(user=request.user, chat_window_id=chat_window_id).delete()
			return Response({"message": "Chat window deleted"}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ChatHistoryView(APIView):
	permission_classes = [IsAuthenticated]

	def get(self, request, chat_window_id):
		try:
			history = ChatHistory.objects.filter(
				user=request.user,
				chat_window__chat_window_id=chat_window_id
			).order_by('created_at')

			messages = []
			for item in history:
				messages.append({
					"user_prompt": item.user_prompt,
					"llm_response": item.llm_response,
					"model_used": item.model_used,
					"created_at": item.created_at.isoformat()
				})

			return Response({"messages": messages}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ConversationViewIncognito(APIView):
	def post(self, request):
		try:
			user_prompt = request.data.get('user_prompt', '')
			stream_param = request.data.get('stream', True)
			model = request.data.get('model', 'llama3.2')

			if not user_prompt:
				return Response({"error": "prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

			# Anonymize the user prompt to prevent leaking PII
			anon_user_prompt = analyzer.analyze(text=user_prompt, language='en')
			user_prompt_anonymized = anonymizer.anonymize(text=user_prompt, analyzer_results=anon_user_prompt)

			if stream_param:
				# Stream tokens directly from the Flask app
				return StreamingHttpResponse(
					generate_answer_stream(model, user_prompt_anonymized.text),
					content_type='text/event-stream'
				)
			else:
				# Non-streaming: Call Flask with stream=False
				flask_app_url = "http://127.0.0.1:6901/ask_model"
				r = requests.post(flask_app_url, json={"model": model, "prompt": user_prompt_anonymized.text, "stream": False})

				if r.status_code != 200:
					return Response({"error": f"Error from Flask: {r.status_code}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

				try:
					data = r.json()
					full_response = data.get("answer", r.text)
				except json.JSONDecodeError:
					full_response = r.text

				return Response({"answer": full_response}, status=status.HTTP_200_OK)

		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FileUploadView(APIView):
	permission_classes = [IsAuthenticated]

	def post(self, request):
		try:
			file = request.FILES.get('file')
			if not file:
				return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)

			# Validate file type
			allowed_extensions = ['.txt', '.pdf']
			original_filename, original_extension = os.path.splitext(file.name)
			if original_extension.lower() not in allowed_extensions:
				return Response({"error": "Invalid file type. Only .txt and .pdf files are allowed."},
				                status=status.HTTP_400_BAD_REQUEST)

			# Define the upload directory
			upload_dir = "/Users/Maccy-Mudgal/Documents/Projects/AI Engineer/Model Hosting/uploaded_data"
			os.makedirs(upload_dir, exist_ok=True)

			# Format the new filename
			user_name = request.user.username
			datetime_str = datetime.now().strftime("%Y%m%d_%H%M%S")
			new_filename = f"{user_name}_{datetime_str}_{original_filename}{original_extension}"
			file_path = os.path.join(upload_dir, new_filename)

			# Save the file
			with open(file_path, 'wb+') as destination:
				for chunk in file.chunks():
					destination.write(chunk)

			return Response({"message": "File uploaded successfully", "file_path": file_path}, status=status.HTTP_201_CREATED)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
