from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from presidio_analyzer import AnalyzerEngine
from presidio_anonymizer import AnonymizerEngine

analyzer = AnalyzerEngine()
anonymizer = AnonymizerEngine()

class ConversationView(APIView):
	def post(self, request):
		try:
			user_prompt = request.data.get('user_prompt', '')
			if not user_prompt:
				return Response({"error": "user_prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

            # Anonymize the response to prevent leaking PII back to the client
			anon_user_prompt = analyzer.analyze(text=user_prompt, language='en')
			user_prompt = anonymizer.anonymize(text=user_prompt, analyzer_results=anon_user_prompt)

			# TODO: Pass the user_prompt to the actual LLM here
			# Simulating an LLM response for demonstration:

			return Response({"answer": user_prompt.text}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ConversationViewIncognito(APIView):
	def post(self, request):
		try:
			user_prompt = request.data.get('user_prompt', '')
			if not user_prompt:
				return Response({"error": "user_prompt is required"}, status=status.HTTP_400_BAD_REQUEST)

			# Anonymize the response to prevent leaking PII back to the client
			anon_user_prompt = analyzer.analyze(text=user_prompt, language='en')
			user_prompt = anonymizer.anonymize(text=user_prompt, analyzer_results=anon_user_prompt)

			# TODO: Pass the anonymized_prompt.text to the actual LLM here

			return Response({"answer": user_prompt.text}, status=status.HTTP_200_OK)
		except Exception as e:
			return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
