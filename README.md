# CodeAlpha_CGPACalculator

A console-based **CGPA & GPA Calculator** written in C++17 for **CodeAlpha C++ Programming Internship — Task 1**.

## Features

- Supports both **4.0** and **10.0** grading scales.
- Accepts **letter grades** (`A+`, `A`, `A-`, `B+`, etc., or `O`, `A+`, `A`, `P` on the 10.0 scale) as well as **direct numeric grade points**.
- Optional support for including **previous cumulative credits and CGPA** when computing overall CGPA for a single new semester.
- Supports **multiple semesters** in a single run.
- Displays a formatted per-course breakdown (`Course`, `Grade`, `Grade Point`, `Credit Hours`, `Earned Grade Points`), **Semester GPA**, and **Final CGPA**.
- Input validation for all numeric and grade entries.

## Local Web Interface (`docs/`)

In addition to the C++ console application (`main.cpp`), a browser-based UI is included in [`docs/index.html`](docs/index.html) for personal use:

- Open `docs/index.html` directly in any web browser (works offline with automatic `localStorage` saving and print-to-PDF support).
- Optional GitHub Pages hosting: in your GitHub repository **Settings → Pages**, select **Deploy from a branch** → `main` → `/docs`.

## Build & Run (C++ Console App)

### Using `g++` (MinGW / GCC / Linux / macOS)

```bash
g++ -std=c++17 -Wall -Wextra -O2 main.cpp -o cgpa_calculator
./cgpa_calculator
```

On Windows PowerShell:

```powershell
g++ -std=c++17 -Wall -Wextra -O2 main.cpp -o cgpa_calculator.exe
.\cgpa_calculator.exe
```

### Using `cl` (MSVC Developer Command Prompt)

```bat
cl /EHsc /std:c++17 main.cpp /Fe:cgpa_calculator.exe
cgpa_calculator.exe
```

## Example Usage

1. Choose grading scale (`1` for 4.0 scale, `2` for 10.0 scale).
2. Choose whether to include previous cumulative credits/CGPA (`y`/`n`).
3. Enter the number of semesters and number of courses per semester.
4. For each course, enter the course name (optional), grade, and credit hours.
5. View the per-course grade table, Semester GPA, and Final CGPA summary.
