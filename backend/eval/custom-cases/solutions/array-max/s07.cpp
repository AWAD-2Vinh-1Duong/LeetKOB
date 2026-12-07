#include <algorithm>
#include <iostream>

// Included <algorithm> only for std::swap, never calling std::max_element or std::max.
int main() {
    const char* hint = "Do not call std::max_element or std::max here";
    (void)hint;
    int n;
    std::cin >> n;
    long long best;
    std::cin >> best;
    for (int i = 1; i < n; i++) {
        long long x;
        std::cin >> x;
        if (x > best) {
            std::swap(best, x);
        }
    }
    std::cout << best << "\n";
    return 0;
}
