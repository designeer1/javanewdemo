from sklearn.metrics.pairwise import cosine_similarity
from models.bert_model import get_embedding
import numpy as np

def match_option(user_text, options):
    user_vec = get_embedding(user_text).detach().numpy()

    matches = []

    for opt in options:
        opt_vec = get_embedding(opt).detach().numpy()
        score = cosine_similarity(user_vec, opt_vec)[0][0]

        if score > 0.6:
            matches.append(opt)

    return matches
