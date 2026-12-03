package org.sltech.hinkle;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import static org.mockito.Mockito.mockStatic;

class ApplicationMainTest {
    @Test
    void forwardsArgumentsToSpringBoot() {
        String[] args = {"--server.port=0"};
        try (var spring = mockStatic(SpringApplication.class)) {
            HinkleApplication.main(args);
            spring.verify(() -> SpringApplication.run(HinkleApplication.class, args));
        }
    }
}
