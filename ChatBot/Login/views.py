from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.permissions import IsAuthenticated
from presidio_analyzer import AnalyzerEngine
from presidio_anonymizer import AnonymizerEngine
from .models import Profile

analyzer = AnalyzerEngine()
anonymizer = AnonymizerEngine()

class UserProfileView(APIView):
	permission_classes = [IsAuthenticated]

	def get(self, request):
		profile, created = Profile.objects.get_or_create(user=request.user)
		return Response({
			'theme': profile.theme,
			'stream_preference': profile.stream_preference
		}, status=status.HTTP_200_OK)

	def post(self, request):
		profile, created = Profile.objects.get_or_create(user=request.user)
		
		# Update theme if provided
		theme = request.data.get('theme')
		if theme is not None:
			if theme in ['light', 'dark', 'system']:
				profile.theme = theme
			else:
				return Response({'error': 'Invalid theme'}, status=status.HTTP_400_BAD_REQUEST)

		# Update stream_preference if provided
		stream_preference = request.data.get('stream_preference')
		if stream_preference is not None:
			# Convert to boolean just in case
			if isinstance(stream_preference, str):
				stream_preference = stream_preference.lower() == 'true'
			profile.stream_preference = bool(stream_preference)
			
		profile.save()
		return Response({
			'theme': profile.theme,
			'stream_preference': profile.stream_preference
		}, status=status.HTTP_200_OK)

class HardcodedLoginView(APIView):
	permission_classes = []

	def post(self, request):
		username = request.data.get('username')
		password = request.data.get('password')

		# Hardcoded credentials
		HARD_CODED_USER = "admin"
		HARD_CODED_PASS = "admin123"

		if username == HARD_CODED_USER and password == HARD_CODED_PASS:
			# Get or create the hardcoded user so simplejwt can generate a valid token
			user, created = User.objects.get_or_create(username=HARD_CODED_USER)
			if created:
				user.set_password(HARD_CODED_PASS)
				user.save()

			profile, created = Profile.objects.get_or_create(user=user)

			refresh = RefreshToken.for_user(user)
			return Response({
				'refresh': str(refresh),
				'access': str(refresh.access_token),
				'message': 'Login successful',
				'theme': profile.theme,
				'stream_preference': profile.stream_preference
			}, status=status.HTTP_200_OK)
		else:
			return Response({"error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)


class RegisterView(APIView):
	permission_classes = []

	def post(self, request):
		username = request.data.get('username')
		password = request.data.get('password')

		if not username or not password:
			return Response({"error": "Missing data"}, status=status.HTTP_400_BAD_REQUEST)

		if User.objects.filter(username=username).exists():
			return Response({"error": "Username taken"}, status=status.HTTP_400_BAD_REQUEST)

		user = User.objects.create_user(username=username, password=password)
		user.save()
		return Response({"message": "User created successfully!"}, status=status.HTTP_201_CREATED)

	def get(self, request):
		users = User.objects.all()
		return Response({"users": users}, status=status.HTTP_200_OK)


class AnonymizeMessageView(APIView):
	permission_classes = []

	def post(self, request):
		text = request.data.get('text', '')
		if not text:
			return Response({"error": "No text provided"}, status=status.HTTP_400_BAD_REQUEST)

		# Analyze the text for PII
		results = analyzer.analyze(text=text, language='en')

		# Anonymize the findings
		anonymized_result = anonymizer.anonymize(text=text, analyzer_results=results)

		return Response({
			"original_text": text,
			"anonymized_text": anonymized_result.text
		}, status=status.HTTP_200_OK)
