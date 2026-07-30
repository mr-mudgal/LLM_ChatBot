"""
URL configuration for ChatBot project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include

from .views import *

urlpatterns = [
	path("admin/", admin.site.urls),
	path("ask_chatbot", ConversationView.as_view()),
	path("ask_chatbot_incognito", ConversationViewIncognito.as_view()),
	path("chat_history/<uuid:chat_window_id>", ChatHistoryView.as_view()),
	path("chat_windows", ChatWindowListView.as_view()),
	path("chat_window/<uuid:chat_window_id>", ChatWindowDetailView.as_view()),
	path("models", OllamaModelsView.as_view()),
	path("login/", include("Login.urls")),
	path("upload", FileUploadView.as_view()),
]
