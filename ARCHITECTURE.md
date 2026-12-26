# GM16.1 · machine contract

~~~mermaid
flowchart TD
 L[GL16 source] --> C[Parser and inline compiler]
 C --> M[Assembler and two-way map]
 M --> R[Separate instruction ROM]
 R --> F[Fast interpreter]
 R --> G[Gate netlist]
 I[Frame inputs] --> F
 F --> D[Latched indexed display]
 F --> S[Snapshots and writer index]
 S --> W[Worker replay and dynamic slice]
 W --> G
 G --> P[Retirement check and signal cone]
 W --> P
~~~

**Machine.** Zero-based instruction PC, 16-bit wrapping word addressing, separate ROM of up to 65536 slots. Each slot is two little-endian words. Bits 15..12 opcode, 11..9 A, 8..6 B, 5..0 reserved zero, followed by K. Missing slots and nonzero reserved bits trap before commit. Eight unrestricted registers. All arithmetic wraps at 16 bits without carry flags. CMP alone changes LT and EQ, interpreting high-bit values as two's complement. Reset synchronously clears architectural and display state at instruction boundaries, random seed 1. No entropy device. PC increments unless a jump is taken. The instruction number starts at 1. Input frames start at 0.

|Hex|Operation|
|---|---|
|0|LI A = K|
|1, 2|LD A = RAM[B+K], ST RAM[B+K] = A|
|3, 4|ADD, SUB update A with A op B|
|5, 6, 7|AND, OR, XOR update A|
|8, 9|SHL, logical SHR use B mod 16|
|A|CMP signed A with B|
|B, C, D|BLT, BEQ, JMP absolute slot K|
|E|IN A = sampled thrust|
|F|FRAME latch display, increment frame and input cursor|

Data RAM spans 0000–ffff. Video is 8000–afff, 128×96 row-major. The display keeps the full stored word and maps the low nibble through the fixed palette at presentation. Previous display remains unchanged until FRAME. IN samples a one-bit device held constant for one update. 50,000 retirements per frame maximum. Flight logs stop at 160 samples. The search includes the update that performs the collision. Fuel decrements only on an actual burn. The source generator expands original pixel patterns into ordinary stores in cargo.gl, including gauges, cargo, plume, debris, planet and pad. The host does not draw any of them. The white cursor is an inspection overlay.

**Clock and boundaries.** gates.js constructs the actual pin and Boolean DAG. A rising fetch edge captures the ROM words selected by PC through IR/K multiplexers. The complementary phase enables execution with a two-port register mux tree, ripple addition/subtraction, Boolean barrel shifts, equality and signed magnitude comparison by sign-bit inversion and lower-bit propagation. The execution edge samples the register enables, PC, flags, RAM write and FRAME lines simultaneously. Register Q values use packed words at boundaries, broken into individual wires for computation. The previous IR is dead on the following fetch. Both phases are advanced inside one circuit call. ROM, RAM, clock scheduling, the register storage cells, device latching and reset clearing are behavioral. RAM read is combinational, writes are visible on the next cycle. This models digital logic only. No transistor physics or delay model. The comparator view starts at the final healthy less-than stage. A test-only FAULT pin ORs equality into the result before flag latching.

**GL16.** One statement per line, i16 only, unsigned bit-pattern literals 0–65535, signed comparisons, nested parentheses and equal-precedence left-associative binary operators. Named globals, zero-argument nonrecursive inline functions, if/else, while, key, put offset, value, read(offset), frame. R7 is reserved for zero. Labels resolve in two passes. Map entries include one-based statement ranges with exclusive ends, dynamic control PCs and inline call lines. A branch's dynamic instance governs only its structured region. No arbitrary external code is accepted by the page.

**Time travel.** Checkpoint every eight frames, immutable input log and per-address final store IDs per changed frame. A click first locates the correct latched frame. A worker reconstructs def-use edges in typed arrays from reset through the selected write, then materializes detailed events only for the reachable slice, separately tracking value, address and enclosing conditions. This deliberately trades bounded replay time for avoiding long-lived full event logs. A short window starting up to twelve retirements before the selected operation is reconstructed from a frame checkpoint and compared step by step. A comparator and its consuming branch are separate clock positions. A foreground track retains its own input log. Older forks can be regenerated on selection. The same-input control is deterministic. First input, first register/flag/PC/store difference (excluding the input latch), first unequal next PC and first changed latched image are measured separately on the common prefix. Input comparison includes planned samples. A dependency alone does not prove an outcome change.

**Verification.** tests/diff.js covers all 16 opcodes, signed limits, PC and data wrap, both conditional exits, reset, illegal encodings, a comparator mutation, per-store equality, periodic full RAM/display checks and the complete live ROM. tests/verify.js compares a gate-observer full log independently with the sparse lookup, checks arbitrary replay positions and every single-flip candidate. tests/replay.js rebuilds and byte-compares the case. Browser tests use the real Qt Chromium engine and an appended test driver on a loopback subpath plus an unmodified build smoke test. The test driver is excluded from the preview.
