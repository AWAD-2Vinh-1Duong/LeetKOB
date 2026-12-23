#include <iostream>
#include <queue>

long long scan_one_pass(int n) {
    std::priority_queue<long long> running;
    for (int i = 0; i < n; i++) {
        long long x;
        std::cin >> x;
        running.push(x);
    }
    return running.top();
}

int main() {
    int n;
    std::cin >> n;
    std::cout << scan_one_pass(n) << "\n";
    return 0;
}
