from django.db import models
from django.contrib.auth.models import User

class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    theme = models.CharField(max_length=10, default='light')
    stream_preference = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.user.username}'s profile"
