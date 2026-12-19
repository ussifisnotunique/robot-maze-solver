from pathlib import Path

from flask import Flask, jsonify, request

from backend.presets import get_preset
from backend.solver import HEADINGS, solve

ROOT = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=str(ROOT / "frontend"), static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024


def validate_world(data):
    if not isinstance(data, dict):
        raise ValueError("Expected a world object.")
    width, height = data.get("width"), data.get("height")
    if any(type(n) is not int or not 2 <= n <= 30 for n in (width, height)):
        raise ValueError("Width and height must be integers from 2 to 30.")

    def cell(value):
        return (isinstance(value, list) and len(value) == 2
                and all(type(n) is int for n in value)
                and 1 <= value[0] <= width and 1 <= value[1] <= height)

    if not cell(data.get("start")) or not cell(data.get("goal")):
        raise ValueError("Start and goal must be valid cell coordinates.")
    heading = data.get("heading", "E")
    if heading not in HEADINGS:
        raise ValueError("Heading must be E, N, W or S.")
    walls = data.get("walls", [])
    if not isinstance(walls, list) or len(walls) > 2 * width * height:
        raise ValueError("Invalid wall list.")
    for wall in walls:
        if (not isinstance(wall, list) or len(wall) != 3
                or not cell(wall[:2]) or wall[2] not in ("E", "N")
                or (wall[2] == "E" and wall[0] == width)
                or (wall[2] == "N" and wall[1] == height)):
            raise ValueError("Walls must be internal E or N edges.")
    gravel = data.get("gravel", [])
    if not isinstance(gravel, list) or len(gravel) > width * height or not all(cell(c) for c in gravel):
        raise ValueError("Gravel must contain valid cell coordinates.")
    if data["start"] in gravel or data["goal"] in gravel:
        raise ValueError("Start and goal cannot be on gravel.")
    return width, height, data["start"], data["goal"], walls, heading, gravel


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/api/preset")
def preset():
    return jsonify(get_preset())


@app.post("/api/solve")
def solve_world():
    try:
        args = validate_world(request.get_json(silent=True))
    except ValueError as error:
        return jsonify(error=str(error)), 400
    return jsonify(solve(*args))


@app.errorhandler(413)
def too_large(_error):
    return jsonify(error="Request is too large."), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
