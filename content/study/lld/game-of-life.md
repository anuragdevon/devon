---
title: "Conway's Game of Life"
subtitle: "Four rules, and one bug everyone writes."
description: "Rules kept apart from the grid, dense and infinite boards, why updating in place breaks, a parallel step without locks, cycle detection, and the O(1)-space LeetCode 289 trick."
date: 2026-12-25
track: lld
weight: 14
demo: game-of-life
---

The rules fit in four lines, so nobody is graded on knowing them. You're graded on what surrounds them: whether the rules know about the grid, whether you change cells that others still need to read, and what happens when the interviewer says "now make the board infinite".

> [!TIP] The short version
> - **Every cell changes at the same moment,** so read from one board and write to another.
> - **The rule is a pure function** of `(alive, neighbours)`; the grid is a separate interface.
> - **Dense array** for small busy boards, **set of live cells** for infinite ones.
> - **Immutable generations** give safe readers, a parallel step and replay almost for free.

## Play with it

{{< demo "game-of-life" >}}Tap cells to draw. Then pick the blinker, switch to "In place" and press Step to see the bug.{{< /demo >}}

A blinker should flip between flat and upright forever. In place, it breaks on the very first step: a cell is born, and the next cell counts it as a neighbour one generation too early.

## Requirements

| Cell now | Live neighbours (of 8) | Next |
|----------|------------------------|------|
| Alive | fewer than 2 | Dies (too lonely) |
| Alive | 2 or 3 | Lives |
| Alive | more than 3 | Dies (too crowded) |
| Dead | exactly 3 | Is born |

This is written **B3/S23**: born with 3, survives with 2 or 3. Agree on the rest before coding:

1. Start from a pattern, then advance one generation or N.
2. Show the board, the generation number and the population.
3. Detect when nothing new will happen: extinct, still, or repeating with period P.
4. Leave room for other rules (HighLife is B36/S23) and other boards.

Good questions to ask: is the board bounded, and what is beyond the edge? How big, and how full? Does anything read the board while it's stepping?

## Design

| Class | Responsibility |
|-------|----------------|
| `Cell` | An immutable `(row, col)`, used as a set and map key |
| `Rule` (interface) | `nextState(alive, liveNeighbours)`. Knows nothing about grids |
| `Grid` (interface) | One generation, immutable. `next(rule)` returns a **new** grid |
| `DenseGrid` | `boolean[][]` for a bounded board; edges are `DEAD` or `WRAP` |
| `SparseGrid` | A `Set<Cell>` of live cells for an infinite board |
| `Simulation` | The current grid, generation count, cycle detection and listeners |
| `GenerationListener` | Observer: a console renderer, statistics, a UI |

## Core code

```java
record Cell(int row, int col) {
    static final int[][] OFFSETS = {{-1,-1},{-1,0},{-1,1},{0,-1},{0,1},{1,-1},{1,0},{1,1}};
}

/** Pure function of (alive, neighbours). Easy to unit test, easy to swap. */
interface Rule { boolean nextState(boolean alive, int liveNeighbours); }

/** Any "life-like" rule in B/S notation: B3/S23 (Conway), B36/S23 (HighLife), B2/S (Seeds). */
final class LifeLikeRule implements Rule {
    static final LifeLikeRule CONWAY = parse("B3/S23");
    private final boolean[] born = new boolean[9], survive = new boolean[9];

    private LifeLikeRule() {}
    static LifeLikeRule parse(String spec) {             // "B3/S23"
        String[] parts = spec.toUpperCase().split("/");
        if (parts.length != 2 || !parts[0].startsWith("B") || !parts[1].startsWith("S"))
            throw new IllegalArgumentException("Expected B<digits>/S<digits>: " + spec);
        LifeLikeRule r = new LifeLikeRule();
        for (char ch : parts[0].substring(1).toCharArray()) r.born[ch - '0'] = true;
        for (char ch : parts[1].substring(1).toCharArray()) r.survive[ch - '0'] = true;
        return r;
    }
    boolean bornOnZero() { return born[0]; }
    public boolean nextState(boolean alive, int n) { return alive ? survive[n] : born[n]; }
}

/** One generation. Immutable: next() builds a new grid, so readers never see a half-updated board. */
interface Grid {
    boolean isAlive(Cell c);
    Grid next(Rule rule);
    Set<Cell> liveCells();
    default long population() { return liveCells().size(); }
}

enum Boundary { DEAD, WRAP }                             // WRAP = torus: left edge touches right edge

final class DenseGrid implements Grid {
    private final int rows, cols; private final boolean[][] cells; private final Boundary boundary;

    DenseGrid(int rows, int cols, Set<Cell> live, Boundary boundary) {
        this(rows, cols, new boolean[rows][cols], boundary);
        for (Cell c : live) {
            if (c.row() < 0 || c.col() < 0 || c.row() >= rows || c.col() >= cols)
                throw new IllegalArgumentException("Cell outside board: " + c);
            cells[c.row()][c.col()] = true;
        }
    }
    private DenseGrid(int rows, int cols, boolean[][] cells, Boundary boundary) {
        this.rows = rows; this.cols = cols; this.cells = cells; this.boundary = boundary;
    }

    public boolean isAlive(Cell c) { return aliveAt(c.row(), c.col()); }

    private boolean aliveAt(int r, int c) {
        if (boundary == Boundary.WRAP) return cells[Math.floorMod(r, rows)][Math.floorMod(c, cols)];
        return r >= 0 && c >= 0 && r < rows && c < cols && cells[r][c];
    }
    private int liveNeighbours(int r, int c) {
        int n = 0;
        for (int[] d : Cell.OFFSETS) if (aliveAt(r + d[0], c + d[1])) n++;
        return n;
    }

    /** Double buffering: read only from `cells`, write only to `nextCells`. Rows are independent, so parallel is safe. */
    public Grid next(Rule rule) {
        boolean[][] nextCells = new boolean[rows][cols];
        IntStream.range(0, rows).parallel().forEach(r -> {
            for (int c = 0; c < cols; c++) nextCells[r][c] = rule.nextState(cells[r][c], liveNeighbours(r, c));
        });
        return new DenseGrid(rows, cols, nextCells, boundary);
    }

    public Set<Cell> liveCells() {
        Set<Cell> live = new HashSet<>();
        for (int r = 0; r < rows; r++) for (int c = 0; c < cols; c++) if (cells[r][c]) live.add(new Cell(r, c));
        return Set.copyOf(live);
    }
    int rows() { return rows; }
    int cols() { return cols; }
}

/** Infinite board. Work per step is O(live cells), not O(area). */
final class SparseGrid implements Grid {
    private final Set<Cell> live;
    SparseGrid(Set<Cell> live) { this.live = Set.copyOf(live); }

    public boolean isAlive(Cell c) { return live.contains(c); }
    public Set<Cell> liveCells() { return live; }

    public Grid next(Rule rule) {
        if (rule instanceof LifeLikeRule l && l.bornOnZero())
            throw new IllegalArgumentException("B0 rules fill an infinite board in one step");
        // Only live cells and their neighbours can change. Count neighbours by "spraying" from each live cell.
        Map<Cell, Integer> counts = new HashMap<>();
        for (Cell c : live) {
            counts.merge(c, 0, Integer::sum);              // keep isolated live cells in the map (matters for S0 rules)
            for (int[] d : Cell.OFFSETS) counts.merge(new Cell(c.row() + d[0], c.col() + d[1]), 1, Integer::sum);
        }
        Set<Cell> nextLive = new HashSet<>();
        counts.forEach((cell, n) -> { if (rule.nextState(live.contains(cell), n)) nextLive.add(cell); });
        return new SparseGrid(nextLive);
    }
}

enum Status { RUNNING, EXTINCT, STILL_LIFE, OSCILLATING }

interface GenerationListener { void onGeneration(Grid grid, long generation); }

class Simulation {
    private final Rule rule;
    private volatile Grid current;                        // readers (UI, API) get a consistent snapshot without locking
    private volatile long generation;
    private Status status = Status.RUNNING;
    private volatile int period;                          // set when OSCILLATING
    private final Map<Set<Cell>, Long> seen = new HashMap<>();   // state -> generation first seen
    private final List<GenerationListener> listeners = new CopyOnWriteArrayList<>();

    Simulation(Grid seed, Rule rule) {
        this.current = seed; this.rule = rule;
        seen.put(seed.liveCells(), 0L);
    }
    void addListener(GenerationListener l) { listeners.add(l); }
    Grid snapshot() { return current; }
    long generation() { return generation; }
    int period() { return period; }

    /** One writer at a time; the swap of `current` is a single volatile write. */
    synchronized Status step() {
        if (status != Status.RUNNING) return status;
        Grid next = current.next(rule);
        generation++;
        current = next;
        Set<Cell> state = next.liveCells();
        Long firstSeen = seen.putIfAbsent(state, generation);
        if (state.isEmpty()) status = Status.EXTINCT;
        else if (firstSeen != null) {
            period = (int) (generation - firstSeen);
            status = period == 1 ? Status.STILL_LIFE : Status.OSCILLATING;
        }
        for (GenerationListener l : listeners) l.onGeneration(next, generation);
        return status;
    }

    synchronized Status run(int maxGenerations) {
        for (int i = 0; i < maxGenerations && step() == Status.RUNNING; i++) { }
        return status;
    }
}

class ConsoleRenderer implements GenerationListener {
    private final int rows, cols;                         // the window to draw (an infinite board has no natural size)
    ConsoleRenderer(int rows, int cols) { this.rows = rows; this.cols = cols; }
    public void onGeneration(Grid g, long gen) {
        StringBuilder sb = new StringBuilder("Gen " + gen + ", population " + g.population() + "\n");
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) sb.append(g.isAlive(new Cell(r, c)) ? 'O' : '.');
            sb.append('\n');
        }
        System.out.print(sb);
    }
}

final class Patterns {
    /** Rows of '.' (dead) and 'O' (alive), placed with the top-left at (top, left). */
    static Set<Cell> parse(int top, int left, String... rows) {
        Set<Cell> live = new HashSet<>();
        for (int r = 0; r < rows.length; r++)
            for (int c = 0; c < rows[r].length(); c++)
                if (rows[r].charAt(c) == 'O') live.add(new Cell(top + r, left + c));
        return live;
    }
    static Set<Cell> blinker(int top, int left) { return parse(top, left, "OOO"); }
    static Set<Cell> glider(int top, int left)  { return parse(top, left, ".O.", "..O", "OOO"); }
}

// Usage
Simulation sim = new Simulation(new DenseGrid(10, 10, Patterns.glider(0, 0), Boundary.WRAP), LifeLikeRule.CONWAY);
sim.addListener(new ConsoleRenderer(10, 10));
Status s = sim.run(100);   // a glider on a 10x10 torus returns to its start: OSCILLATING with period 40
```

## Concurrency and edge cases

- **Updating in place is the classic bug.** Use two boards, or the bit trick below when memory is tight.
- **The parallel step needs no locks.** Each output row is written by one thread, and the input is never written.
- **Readers always see a whole generation,** because grids are immutable and `current` is `volatile`.
- **Edges change the result.** On a `DEAD` edge a glider crashes into the corner and becomes a block. With `WRAP` it walks forever. Say which one you chose.
- **Cycle detection costs memory:** it keeps every past state. Cap the history, or store a hash per state and compare fully only when a hash matches.

## Design decisions to explain

- **Rule apart from grid (Strategy).** HighLife is a one-line change, and rule tests need no board.
- **Two grids behind one interface.** Dense costs O(rows × cols) per step. Sparse costs O(live cells), which wins when the board is mostly empty.
- **Immutable generations.** Undo and replay are just a list of past grids.
- **Observer for output.** `Simulation` never learns about the console.
- **Neighbour offsets in one table,** instead of eight copied `if` statements.

## The DSA version: in place, O(1) space

LeetCode 289 asks for the same step without a second board. Keep the current state in bit 0, write the next state to bit 1, then shift everything at the end.

```java
public void gameOfLife(int[][] board) {
    int m = board.length, n = board[0].length;
    for (int r = 0; r < m; r++)
        for (int c = 0; c < n; c++) {
            int live = 0;
            for (int dr = -1; dr <= 1; dr++)
                for (int dc = -1; dc <= 1; dc++) {
                    if (dr == 0 && dc == 0) continue;
                    int nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nc >= 0 && nr < m && nc < n) live += board[nr][nc] & 1;  // bit 0 = current
                }
            boolean alive = (board[r][c] & 1) == 1;
            if (alive ? (live == 2 || live == 3) : live == 3) board[r][c] |= 2;          // bit 1 = next
        }
    for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) board[r][c] >>= 1;
}
```

Time is O(m × n), extra space O(1). If the follow-up is "what if the board is infinite?", go to `SparseGrid`.

## Tests to mention

| Start with | Expect |
|------------|--------|
| Empty board, one cell, or two neighbours | `EXTINCT` after 1 step |
| Block (2×2) | `STILL_LIFE`, population stays 4 |
| Blinker (3 in a row) | `OSCILLATING`, period 2 |
| Glider on a sparse grid | The same shape, moved by (+1, +1) every 4 generations |
| Glider on a `DEAD`-edge board | Ends as a block in the corner |
| Same start, dense and sparse, away from edges | The same live cells every generation |

## Extensions

| Follow-up | Change |
|-----------|--------|
| Other rules | Another `LifeLikeRule.parse(...)`; nothing else changes |
| More than two states | `Rule` returns an int or enum, and the grid stores `byte[][]` |
| Huge boards, long runs | Tiles that skip empty areas, then Hashlife, which remembers repeated regions |
| Pause, step back, replay | Keep a bounded deque of past grids |
| Click to toggle cells | `Grid withToggled(Cell)` returns a new grid |
| Spread over many machines | One tile per worker; swap border rows, then wait for everyone before the next step |
