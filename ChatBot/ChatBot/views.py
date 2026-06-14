import json
import requests
import subprocess
from django.http import StreamingHttpResponse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from presidio_analyzer import AnalyzerEngine
from presidio_anonymizer import AnonymizerEngine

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


def generate_answer_stream(model, prompt):
	flask_app_url = "http://127.0.0.1:6901/ask_model_incognito"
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

					# Safely wrap it in JSON so literal \n and markdown characters don't break the frontend's SSE parser
					payload = json.dumps({"answer": token})
					yield f"data: {payload}\n\n"
	except Exception as e:
		error_payload = json.dumps({"error": str(e)})
		yield f"data: {error_payload}\n\n"


class ConversationView(APIView):
	def post(self, request):
		try:
			user_prompt = request.data.get('user_prompt', '')
			if not user_prompt:
				return Response({"error": "user_prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

			# Anonymize the prompt
			anon_user_prompt = analyzer.analyze(text=user_prompt, language='en')
			user_prompt = anonymizer.anonymize(text=user_prompt, analyzer_results=anon_user_prompt)

			# Simulating an LLM response for demonstration:
			return Response({"answer": user_prompt.text}, status=status.HTTP_200_OK)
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
				flask_app_url = "http://127.0.0.1:6901/ask_model_incognito"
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
