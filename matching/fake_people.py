"""Makes realistic-ish fake sign-ups for testing the matching script."""
import random

from match import PACE, FAITH, ENERGY, OFTEN

FOCUS = ["Career and growth", "Family and home", "Adventure and new things", "Stability and calm"]
HANG = ["Coffee and long talks", "Trying something new", "Working on stuff side by side", "Gaming or watching something"]
INTERESTS = [
    "thrifting vintage clothes", "late night diner runs", "Bollywood movies", "pickup basketball", "rock climbing",
    "baking sourdough", "anime", "true crime podcasts", "hiking the canal path", "film photography",
    "learning to code", "K-pop dance covers", "board game nights", "journaling", "farmers markets",
    "Taylor Swift", "jazz records", "chess", "pottery", "running the Raritan trail", "cooking Bangladeshi food",
    "fantasy football", "Formula 1", "crocheting", "spicy food", "poetry", "volunteering", "sneakers",
]
OPENERS = ["Hi someone! ", "Dear stranger, ", "Hey! ", "Hello future friend, "]


def make_people(n, seed=7):
    rnd = random.Random(seed)
    people = []
    for k in range(n):
        track = rnd.choices(["friend", "partner", "either"], [45, 30, 25])[0]
        gender = rnd.choices(["woman", "man", "nonbinary"], [50, 42, 8])[0]
        if track == "friend":
            g, into = None, []
        else:
            g = gender
            r = rnd.random()
            if r < 0.75:
                into = [{"woman": "man", "man": "woman"}.get(gender, rnd.choice(["woman", "man"]))]
            elif r < 0.88:
                into = [gender]
            else:
                into = rnd.sample(["woman", "man", "nonbinary"], 2)
        quiz = {f"b{i}": rnd.randint(1, 5) for i in range(10)}
        quiz["pace"] = rnd.choice(PACE)
        quiz["focus"] = rnd.choice(FOCUS)
        if track in ("partner", "either"):
            quiz.update({f: rnd.randint(1, 5) for f in ("anx1", "anx2", "avo1", "avo2")})
            quiz["kids"] = rnd.choices(["Yes", "No", "Not sure yet"], [45, 20, 35])[0]
            quiz["faith"] = rnd.choice(FAITH)
        if track in ("friend", "either"):
            quiz["energy"] = rnd.choice(ENERGY)
            quiz["hang"] = rnd.choice(HANG)
            if track == "friend":
                quiz["often"] = rnd.choice(OFTEN)
        likes = rnd.sample(INTERESTS, 3)
        text = f"{rnd.choice(OPENERS)}I'm really into {likes[0]} and {likes[1]}. Lately I can't stop thinking about {likes[2]}."
        people.append({"id": f"fake-{k}", "track": track, "gender": g, "interested_in": into, "quiz": quiz, "text": text})
    return people
