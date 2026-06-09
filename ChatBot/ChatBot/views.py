from rest_framework.views import APIView


class ConversationView(APIView):
	@staticmethod
	def post(self, request):
		try:
			return "hello world"
		except Exception as e:
			pass
