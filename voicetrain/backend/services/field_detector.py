from sklearn.metrics.pairwise import cosine_similarity
from models.bert_model import get_embedding
import numpy as np

def detect_field(user_text, fields):
    user_vec = get_embedding(user_text).detach().numpy()

    best_field = None
    best_score = -1

    for field in fields:
        field_vec = get_embedding(field["question"]).detach().numpy()
        score = cosine_similarity(user_vec, field_vec)[0][0]

        if score > best_score:
            best_score = score
            best_field = field

    return best_field
