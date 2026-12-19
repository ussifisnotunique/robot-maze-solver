from collections import deque

HEADINGS = ("E", "N", "W", "S")
DELTAS = {"N": (0, 1), "E": (1, 0), "S": (0, -1), "W": (-1, 0)}


def edge_for(x, y, direction):
    if direction == "W":
        return (x - 1, y, "E")
    if direction == "S":
        return (x, y - 1, "N")
    return (x, y, direction)


def path_to_commands(path, heading):
    commands = []
    facing = HEADINGS.index(heading)
    directions = {delta: direction for direction, delta in DELTAS.items()}

    for current, next_cell in zip(path, path[1:]):
        change = (next_cell[0] - current[0], next_cell[1] - current[1])
        direction = directions[change]
        target = HEADINGS.index(direction)
        turns = (target - facing) % 4
        for _ in range(turns):
            commands.append("turn_left")
        commands.append("move")
        facing = target

    return commands


def solve(width, height, start, goal, walls, heading="E", gravel=()):
    start = tuple(start)
    goal = tuple(goal)
    blocked_walls = {tuple(wall) for wall in walls}
    blocked_cells = {tuple(cell) for cell in gravel}

    distances = [[None for _ in range(width)] for _ in range(height)]
    distances[start[1] - 1][start[0] - 1] = 0
    previous = {start: None}
    queue = deque([start])
    layers = [[list(start)]]

    while queue:
        x, y = queue.popleft()
        cost = distances[y - 1][x - 1]

        for direction, (dx, dy) in DELTAS.items():
            next_x = x + dx
            next_y = y + dy
            next_cell = (next_x, next_y)

            if not (1 <= next_x <= width and 1 <= next_y <= height):
                continue
            if edge_for(x, y, direction) in blocked_walls:
                continue
            if next_cell in blocked_cells:
                continue
            if distances[next_y - 1][next_x - 1] is not None:
                continue

            next_cost = cost + 1
            distances[next_y - 1][next_x - 1] = next_cost
            previous[next_cell] = (x, y)
            queue.append(next_cell)

            if len(layers) <= next_cost:
                layers.append([])
            layers[next_cost].append([next_x, next_y])

    path = []
    if goal in previous:
        cell = goal
        while cell is not None:
            path.append(list(cell))
            cell = previous[cell]
        path.reverse()

    return {
        "reachable": bool(path),
        "cost": len(path) - 1 if path else None,
        "path": path,
        "commands": path_to_commands(path, heading),
        "distances": distances,
        "layers": layers,
    }
