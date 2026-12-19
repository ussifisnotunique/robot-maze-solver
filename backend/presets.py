
def get_preset():
    walls = [[x, 5, "N"] for x in range(1, 6)]
    walls += [[5, y, "E"] for y in (5, 3, 2, 1)]
    walls += [[1, y, "E"] for y in (1, 2, 4)]
    walls += [
        [1, 3, "N"], [2, 3, "N"], [2, 3, "E"], [2, 2, "E"],
        [3, 1, "N"], [3, 2, "E"], [4, 4, "N"], [4, 4, "E"],
        [4, 2, "E"], [5, 3, "N"], [5, 2, "N"],
    ]
    gravel = [[x, y] for y in range(1, 7) for x in range(1, 7)
              if (y == 6 or x == 6) and (x, y) != (6, 4)]
    return {
        "width": 6, "height": 6, "start": [1, 2], "goal": [6, 4],
        "heading": "E", "walls": walls, "gravel": gravel,
    }
