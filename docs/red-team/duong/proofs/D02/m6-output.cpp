#include <iostream>
#include <string>

int main() {
    const std::string block(1024, 'a');
    for (int i = 0; i < 513; ++i) {
        std::cout << block;
        std::cerr << block;
    }
}
