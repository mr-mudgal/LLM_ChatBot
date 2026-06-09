from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import *

urlpatterns = [
	path('signup', RegisterView.as_view()),
	path('api-token-auth', TokenObtainPairView.as_view(), name='token_obtain_pair'),
	path('api-token-refresh', TokenRefreshView.as_view(), name='token_refresh'),
	path('hardcoded-login', HardcodedLoginView.as_view(), name='hardcoded_login'),
	path('anonymize', AnonymizeMessageView.as_view(), name='anonymize_message'),
	path('user-profile', UserProfileView.as_view(), name='user_profile'),
]
