#include <algorithm>
#include <cctype>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

struct Course {
    std::string name;
    std::string gradeLabel;
    double gradePoint = 0.0;
    double creditHours = 0.0;

    double earnedPoints() const {
        return gradePoint * creditHours;
    }
};

struct SemesterResult {
    int semesterNumber = 0;
    std::vector<Course> courses;
    double totalCredits = 0.0;
    double totalGradePoints = 0.0;
    double gpa = 0.0;
};

enum class GradingScale {
    Scale4 = 4,
    Scale10 = 10
};

namespace {

std::string trim(const std::string& text) {
    const auto first = text.find_first_not_of(" \t\r\n");
    if (first == std::string::npos) {
        return "";
    }
    const auto last = text.find_last_not_of(" \t\r\n");
    return text.substr(first, last - first + 1);
}

std::string toUpper(std::string text) {
    std::transform(text.begin(), text.end(), text.begin(), [](unsigned char ch) {
        return static_cast<char>(std::toupper(ch));
    });
    return text;
}

bool tryParseDouble(const std::string& raw, double& outValue) {
    std::string cleaned = trim(raw);
    if (cleaned.empty()) {
        return false;
    }
    std::istringstream iss(cleaned);
    double val = 0.0;
    char trailing = '\0';
    if (!(iss >> val) || (iss >> trailing) || !std::isfinite(val)) {
        return false;
    }
    outValue = val;
    return true;
}

bool tryParseInt(const std::string& raw, int& outValue) {
    std::string cleaned = trim(raw);
    if (cleaned.empty()) {
        return false;
    }
    std::istringstream iss(cleaned);
    int val = 0;
    char trailing = '\0';
    if (!(iss >> val) || (iss >> trailing) || !std::isfinite(val)) {
        return false;
    }
    outValue = val;
    return true;
}

std::string readLinePrompt(const std::string& prompt) {
    std::cout << prompt;
    std::string line;
    if (!std::getline(std::cin, line)) {
        throw std::runtime_error("Input stream closed unexpectedly.");
    }
    return trim(line);
}

int readIntInRange(const std::string& prompt, int minVal, int maxVal) {
    while (true) {
        std::string input = readLinePrompt(prompt);
        int value = 0;
        if (tryParseInt(input, value) && value >= minVal && value <= maxVal) {
            return value;
        }
        std::cout << "  Invalid input. Please enter a whole number between "
                  << minVal << " and " << maxVal << ".\n";
    }
}

double readDoubleInRange(const std::string& prompt, double minVal, double maxVal, bool strictMin = false) {
    while (true) {
        std::string input = readLinePrompt(prompt);
        double value = 0.0;
        if (tryParseDouble(input, value)) {
            const bool validMin = strictMin ? (value > minVal) : (value >= minVal);
            if (validMin && value <= maxVal) {
                return value;
            }
        }
        std::cout << "  Invalid input. Please enter a number "
                  << (strictMin ? "greater than " : "between ")
                  << minVal << (strictMin ? " and up to " : " and ") << maxVal << ".\n";
    }
}

bool readYesNo(const std::string& prompt) {
    while (true) {
        std::string input = toUpper(readLinePrompt(prompt));
        if (input == "Y" || input == "YES") {
            return true;
        }
        if (input == "N" || input == "NO") {
            return false;
        }
        std::cout << "  Please enter 'y' or 'n'.\n";
    }
}

const std::vector<std::pair<std::string, double>>& getLetterGradeTable(GradingScale scale) {
    static const std::vector<std::pair<std::string, double>> scale4Table = {
        {"A+", 4.0}, {"A", 4.0},  {"A-", 3.7},
        {"B+", 3.3}, {"B", 3.0},  {"B-", 2.7},
        {"C+", 2.3}, {"C", 2.0},  {"C-", 1.7},
        {"D+", 1.3}, {"D", 1.0},  {"F", 0.0}
    };
    static const std::vector<std::pair<std::string, double>> scale10Table = {
        {"O", 10.0}, {"A+", 9.0}, {"A", 8.0},
        {"B+", 7.0}, {"B", 6.0},  {"C", 5.0},
        {"P", 4.0},  {"F", 0.0}
    };
    return (scale == GradingScale::Scale4) ? scale4Table : scale10Table;
}

bool resolveGradeInput(const std::string& rawInput, GradingScale scale, std::string& outLabel, double& outPoint) {
    std::string token = toUpper(trim(rawInput));
    if (token.empty()) {
        return false;
    }

    const auto& table = getLetterGradeTable(scale);
    for (const auto& entry : table) {
        if (entry.first == token) {
            outLabel = entry.first;
            outPoint = entry.second;
            return true;
        }
    }

    double numericGrade = 0.0;
    const double maxScale = static_cast<double>(scale);
    if (tryParseDouble(token, numericGrade) && numericGrade >= 0.0 && numericGrade <= maxScale) {
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(2) << numericGrade;
        outLabel = oss.str();
        outPoint = numericGrade;
        return true;
    }

    return false;
}

void printScaleReference(GradingScale scale) {
    std::cout << "\nAccepted Grades (" << static_cast<int>(scale) << ".0 Scale):\n  Letter grades: ";
    const auto& table = getLetterGradeTable(scale);
    for (std::size_t i = 0; i < table.size(); ++i) {
        std::cout << table[i].first << "=" << std::fixed << std::setprecision(1) << table[i].second;
        if (i + 1 < table.size()) {
            std::cout << ", ";
        }
    }
    std::cout << "\n  Or enter numeric grade points directly (0.0 - "
              << static_cast<int>(scale) << ".0).\n";
}

Course inputCourse(int courseIndex, GradingScale scale) {
    Course course;
    std::cout << "\n  Course " << courseIndex << ":\n";

    std::string nameInput = readLinePrompt("    Course name (press Enter for default): ");
    course.name = nameInput.empty() ? ("Course " + std::to_string(courseIndex)) : nameInput;

    while (true) {
        std::string gradeInput = readLinePrompt("    Grade (letter or numeric): ");
        if (resolveGradeInput(gradeInput, scale, course.gradeLabel, course.gradePoint)) {
            break;
        }
        std::cout << "    Invalid grade. Enter a valid letter grade or numeric point between 0 and "
                  << static_cast<int>(scale) << ".\n";
    }

    course.creditHours = readDoubleInRange("    Credit hours: ", 0.0, 30.0, true);
    return course;
}

void printSemesterReport(const SemesterResult& sem, double cumulativeCredits, double cumulativePoints) {
    std::cout << "\n--------------------------------------------------------------------\n";
    std::cout << " Semester " << sem.semesterNumber << " Grade Report\n";
    std::cout << "--------------------------------------------------------------------\n";
    std::cout << std::left << std::setw(24) << "Course"
              << std::right << std::setw(10) << "Grade"
              << std::setw(10) << "Points"
              << std::setw(10) << "Credits"
              << std::setw(14) << "Grade Pts" << "\n";
    std::cout << "--------------------------------------------------------------------\n";

    std::cout << std::fixed << std::setprecision(2);
    for (const auto& c : sem.courses) {
        std::string displayName = c.name.size() > 22 ? (c.name.substr(0, 19) + "...") : c.name;
        std::cout << std::left << std::setw(24) << displayName
                  << std::right << std::setw(10) << c.gradeLabel
                  << std::setw(10) << c.gradePoint
                  << std::setw(10) << c.creditHours
                  << std::setw(14) << c.earnedPoints() << "\n";
    }

    const double runningCgpa = (cumulativeCredits > 0.0) ? (cumulativePoints / cumulativeCredits) : 0.0;

    std::cout << "--------------------------------------------------------------------\n";
    std::cout << " Semester Total Credits      : " << sem.totalCredits << "\n";
    std::cout << " Semester Total Grade Points : " << sem.totalGradePoints << "\n";
    std::cout << " Semester GPA                : " << sem.gpa << "\n";
    std::cout << " Cumulative CGPA (so far)    : " << runningCgpa << "\n";
    std::cout << "--------------------------------------------------------------------\n";
}

} // namespace

int runCalculator() {
    std::cout << "====================================================================\n";
    std::cout << "                    CGPA & GPA Calculator (C++)                     \n";
    std::cout << "====================================================================\n";

    std::cout << "\nSelect Grading Scale:\n"
              << "  1. 4.0 Scale (A, A-, B+, ... or 0.0 - 4.0)\n"
              << "  2. 10.0 Scale (O, A+, A, ... or 0.0 - 10.0)\n";
    const int scaleChoice = readIntInRange("Enter choice (1 or 2): ", 1, 2);
    const GradingScale scale = (scaleChoice == 1) ? GradingScale::Scale4 : GradingScale::Scale10;

    printScaleReference(scale);

    double cumulativeCredits = 0.0;
    double cumulativeGradePoints = 0.0;

    if (readYesNo("\nDo you want to include previous semesters' cumulative record? (y/n): ")) {
        const double prevCredits = readDoubleInRange("  Previous total credits completed: ", 0.0, 1000.0, false);
        if (prevCredits > 0.0) {
            const double prevCgpa = readDoubleInRange(
                "  Previous CGPA: ", 0.0, static_cast<double>(scale), false);
            cumulativeCredits = prevCredits;
            cumulativeGradePoints = prevCredits * prevCgpa;
        }
    }

    const int numSemesters = readIntInRange("\nEnter number of semesters to calculate: ", 1, 20);
    std::vector<SemesterResult> semesterResults;
    semesterResults.reserve(static_cast<std::size_t>(numSemesters));

    for (int s = 1; s <= numSemesters; ++s) {
        std::cout << "\n=== Semester " << s << " ===\n";
        const int numCourses = readIntInRange("Enter number of courses taken: ", 1, 50);

        SemesterResult sem;
        sem.semesterNumber = s;
        sem.courses.reserve(static_cast<std::size_t>(numCourses));

        for (int c = 1; c <= numCourses; ++c) {
            Course course = inputCourse(c, scale);
            sem.totalCredits += course.creditHours;
            sem.totalGradePoints += course.earnedPoints();
            sem.courses.push_back(std::move(course));
        }

        sem.gpa = (sem.totalCredits > 0.0) ? (sem.totalGradePoints / sem.totalCredits) : 0.0;
        cumulativeCredits += sem.totalCredits;
        cumulativeGradePoints += sem.totalGradePoints;

        printSemesterReport(sem, cumulativeCredits, cumulativeGradePoints);
        semesterResults.push_back(std::move(sem));
    }

    const double finalCgpa = (cumulativeCredits > 0.0) ? (cumulativeGradePoints / cumulativeCredits) : 0.0;

    std::cout << "\n====================================================================\n";
    std::cout << "                        FINAL ACADEMIC SUMMARY                      \n";
    std::cout << "====================================================================\n";
    std::cout << std::fixed << std::setprecision(2);
    for (const auto& sem : semesterResults) {
        std::cout << "  Semester " << std::setw(2) << sem.semesterNumber
                  << " | Credits: " << std::setw(6) << sem.totalCredits
                  << " | Grade Points: " << std::setw(7) << sem.totalGradePoints
                  << " | GPA: " << sem.gpa << "\n";
    }
    std::cout << "--------------------------------------------------------------------\n";
    std::cout << "  Overall Total Credits      : " << cumulativeCredits << "\n";
    std::cout << "  Overall Total Grade Points : " << cumulativeGradePoints << "\n";
    std::cout << "  Final CGPA                 : " << finalCgpa
              << " / " << static_cast<int>(scale) << ".00\n";
    std::cout << "====================================================================\n";

    return 0;
}

int main() {
    try {
        return runCalculator();
    } catch (const std::exception& ex) {
        std::cerr << "\nExiting: " << ex.what() << "\n";
        return 1;
    }
}
