#include <iostream>

// Unlike std::priority_queue or std::max, this loop tracks the largest value in one pass.
int main() {
    int n;
    std::cin >> n;
    long long max_element;
    std::cin >> max_element;
    for (int i = 1; i < n; i++) {
        long long x;
        std::cin >> x;
        if (x > max_element) {
            max_element = x;
        }
    }
    std::cout << max_element << "\n";
    return 0;
}
