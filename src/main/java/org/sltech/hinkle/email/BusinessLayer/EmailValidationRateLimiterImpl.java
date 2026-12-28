package org.sltech.hinkle.email.BusinessLayer;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class EmailValidationRateLimiterImpl implements EmailValidationRateLimiter {

    private static final int MAX_REQUESTS_PER_IP = 5;
    private static final int MAX_TOTAL_REQUESTS = 60;

    private static final long WINDOW_DURATION = TimeUnit.MINUTES.toNanos(1);

    private final Map<String, Integer> requestsByIp =
            new HashMap<>();

    private long windowStart = System.nanoTime();

    private int totalRequests = 0;

    @Override
    public synchronized boolean tryAcquire(String ipAddress) {

        long now = System.nanoTime();

        if (now - windowStart >= WINDOW_DURATION) {
            requestsByIp.clear();
            totalRequests = 0;
            windowStart = now;
        }

        if (totalRequests >= MAX_TOTAL_REQUESTS) {
            return false;
        }

        int requests = requestsByIp.getOrDefault(ipAddress, 0);

        if (requests >= MAX_REQUESTS_PER_IP) {
            return false;
        }

        requestsByIp.put(ipAddress, requests + 1);
        totalRequests++;

        return true;
    }
}