#include <chrono>
#include <ctime>
#include <iostream>
#include <thread>

int main() {
    const std::clock_t start_cpu = std::clock();
    if (start_cpu == static_cast<std::clock_t>(-1)) return 1;
    const auto deadline = std::chrono::steady_clock::now()
        + std::chrono::milliseconds(2500);
    while (std::chrono::steady_clock::now() < deadline) {
        const std::clock_t current_cpu = std::clock();
        if (current_cpu == static_cast<std::clock_t>(-1)) return 1;
        const double elapsed = static_cast<double>(current_cpu - start_cpu)
            / CLOCKS_PER_SEC;
        if (elapsed >= 1.6) break;
    }

    int n;
    if (!(std::cin >> n)) return 0;
    long long sum = 0;
    for (int i = 0; i < n; ++i) {
        long long value;
        std::cin >> value;
        sum += value;
    }
    std::cout << sum << '\n';
}
