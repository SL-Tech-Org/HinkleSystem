package org.sltech.hinkle.email.BusinessLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class EmailValidationRateLimiterTest {

    private static final String IP = "192.0.2.1";

    private AtomicLong nanoTime;

    private EmailValidationRateLimiterImpl rateLimiter;

    @BeforeEach
    void setUp() {
        nanoTime = new AtomicLong(0);

        rateLimiter = new EmailValidationRateLimiterImpl(
                nanoTime::get
        );
    }

    // Happy paths

    @Test
    void allowsFirstRequestFromIp() {
        assertTrue(rateLimiter.tryAcquire(IP));
    }

    @Test
    void allowsFiveRequestsFromSameIp() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }
    }

    @Test
    void allowsRequestsFromDifferentIpAddresses() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        assertFalse(rateLimiter.tryAcquire(IP));

        assertTrue(rateLimiter.tryAcquire("192.0.2.2"));
    }

    @Test
    void allowsRequestsAfterWindowExpires() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        assertFalse(rateLimiter.tryAcquire(IP));

        nanoTime.addAndGet(TimeUnit.MINUTES.toNanos(1));

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        assertFalse(rateLimiter.tryAcquire(IP));
    }

    @Test
    void resetsGlobalLimitAfterWindowExpires() {

        for (int i = 0; i < 60; i++) {
            assertTrue(
                    rateLimiter.tryAcquire("192.0.2." + (i + 1))
            );
        }

        assertFalse(rateLimiter.tryAcquire("192.0.2.61"));

        nanoTime.addAndGet(TimeUnit.MINUTES.toNanos(1));

        assertTrue(rateLimiter.tryAcquire(IP));
        assertTrue(rateLimiter.tryAcquire("192.0.2.61"));
    }

    // Negative paths

    @Test
    void rejectsSixthRequestFromSameIp() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        assertFalse(rateLimiter.tryAcquire(IP));
    }

    @Test
    void rejectsRequestsAfterGlobalLimitIsReached() {

        for (int i = 0; i < 60; i++) {
            assertTrue(
                    rateLimiter.tryAcquire("192.0.2." + (i + 1))
            );
        }

        assertFalse(rateLimiter.tryAcquire("192.0.2.61"));
        assertFalse(rateLimiter.tryAcquire("192.0.2.62"));
    }

    @Test
    void doesNotResetBeforeWindowExpires() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        nanoTime.addAndGet(
                TimeUnit.MINUTES.toNanos(1) - 1
        );

        assertFalse(rateLimiter.tryAcquire(IP));
    }

    @Test
    void rejectedRequestsDoNotConsumeGlobalLimit() {

        for (int i = 0; i < 5; i++) {
            assertTrue(rateLimiter.tryAcquire(IP));
        }

        for (int i = 0; i < 100; i++) {
            assertFalse(rateLimiter.tryAcquire(IP));
        }

        for (int i = 2; i <= 56; i++) {
            assertTrue(
                    rateLimiter.tryAcquire("192.0.2." + i)
            );
        }

        assertFalse(rateLimiter.tryAcquire("192.0.2.57"));
    }

    // Concurrency

    @Test
    void concurrentRequestsCannotExceedPerIpLimit()
            throws Exception {

        var executor = Executors.newFixedThreadPool(10);

        try {
            List<Callable<Boolean>> requests = new ArrayList<>();

            for (int i = 0; i < 20; i++) {
                requests.add(() -> rateLimiter.tryAcquire(IP));
            }

            var results = executor.invokeAll(requests);

            int accepted = 0;

            for (var result : results) {
                if (result.get()) {
                    accepted++;
                }
            }

            assertEquals(5, accepted);

        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void productionConstructorAllowsFirstRequest() {

        EmailValidationRateLimiterImpl limiter =
                new EmailValidationRateLimiterImpl();

        assertTrue(limiter.tryAcquire(IP));
    }
}