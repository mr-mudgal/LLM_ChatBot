from django.db import models
from django.contrib.auth.models import User
import uuid

class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    theme = models.CharField(max_length=10, default='light')
    stream_preference = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.user.username}'s profile"

class ChatWindow(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='chat_windows')
    chat_window_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    chat_window_title = models.CharField(max_length=255, default="New Chat")
    context = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'window_master'

    def __str__(self):
        return f"{self.chat_window_title} ({self.user.username})"

class ChatHistory(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='chat_history')
    chat_window = models.ForeignKey(ChatWindow, on_delete=models.CASCADE, related_name='messages', to_field='chat_window_id', null=True, blank=True)
    user_prompt = models.TextField()
    llm_response = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    model_used = models.CharField(max_length=50, default='llama3.2')

    def save(self, *args, **kwargs):
        # If no chat_window is provided, try to find the latest one for this user
        if not self.chat_window:
            latest_window = ChatWindow.objects.filter(user=self.user).order_by('-created_at').first()
            if latest_window:
                self.chat_window = latest_window
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Chat by {self.user.username} at {self.created_at}"
