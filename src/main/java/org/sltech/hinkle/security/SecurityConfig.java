package org.sltech.hinkle.security;

import com.google.firebase.auth.FirebaseAuth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.access.hierarchicalroles.RoleHierarchyImpl;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public RoleHierarchy roleHierarchy() {
        return RoleHierarchyImpl.fromHierarchy("ROLE_OWNER > ROLE_EMPLOYEE");
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, FirebaseAuth firebaseAuth)
            throws Exception {

        http.csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(
                        exception ->
                                exception
                                        .authenticationEntryPoint(
                                                (request, response, error) ->
                                                        response.setStatus(401))
                                        .accessDeniedHandler(
                                                (request, response, error) ->
                                                        response.setStatus(403)))
                .authorizeHttpRequests(
                        auth ->
                                auth.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR)
                                        .permitAll()

                                        // Public customer registration
                                        .requestMatchers(HttpMethod.POST, "/api/customers/register",
                                                "/api/customers/email-verification",
                                                "/api/customers/validate-email",
                                                "/api/customers/email-verification/confirm",
                                                "/api/auth/password-reset")
                                        .permitAll()

                                        // Owner-only service administration (must precede public
                                        // wildcard).
                                        .requestMatchers(HttpMethod.GET, "/api/services/manage")
                                        .hasRole("OWNER")
                                        .requestMatchers(HttpMethod.POST, "/api/services")
                                        .hasRole("OWNER")

                                        // Public endpoints
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/",
                                                "/actuator/health",
                                                "/api/services",
                                                "/api/services/*",
                                                "/api/services/*/image",
                                                "/api/services/*/prices",
                                                "/api/services/*/reviews",
                                                "/api/services/*/discounts",
                                                "/api/discounts")
                                        .permitAll()

                                        // Current authenticated user
                                        .requestMatchers(HttpMethod.GET, "/api/auth/current-user")
                                        .authenticated()

                                        // Customer-only endpoints
                                        .requestMatchers(
                                                "/api/customers/me", "/api/customers/me/**")
                                        .hasRole("CUSTOMER")
                                        .requestMatchers(HttpMethod.POST, "/api/customers")
                                        .hasRole("CUSTOMER")
                                        .requestMatchers("/api/reviews/**")
                                        .hasRole("CUSTOMER")
                                        .requestMatchers(HttpMethod.PATCH, "/api/appointments/*/reschedule")
                                        .hasRole("CUSTOMER")
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/appointments/*/reschedule/availability")
                                        .hasRole("CUSTOMER")

                                        // Staff schedule reads must precede the owner-only schedules wildcard.
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/schedules/employees",
                                                "/api/schedules/me",
                                                "/api/schedules/appointments/*")
                                        .hasRole("EMPLOYEE")

                                        // Owner-only endpoints
                                        .requestMatchers(
                                                "/api/reports/**",
                                                "/api/expenses/**",
                                                "/api/employees/**",
                                                "/api/schedules/employees/**")
                                        .hasRole("OWNER")
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/customers",
                                                "/api/customers/*")
                                        .hasRole("OWNER")
                                        .requestMatchers("/api/services/**", "/api/discounts/**")
                                        .hasRole("OWNER")
                                        .requestMatchers(
                                                HttpMethod.GET, "/api/appointments/*/employees")
                                        .hasRole("OWNER")
                                        .requestMatchers(
                                                HttpMethod.PUT, "/api/appointments/*/employees")
                                        .hasRole("OWNER")

                                        //Only the owner can create a new employee or see all employees info
                                        .requestMatchers(HttpMethod.POST, "/api/employees/register-employee")
                                        .hasRole("OWNER")

                                        // Employee and Owner endpoints
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/customers/*/vehicles")
                                        .hasRole("EMPLOYEE")
                                        .requestMatchers(
                                                HttpMethod.PATCH, "/api/appointments/*/status")
                                        .hasRole("EMPLOYEE")
                                        .requestMatchers(HttpMethod.POST, "/api/appointments/*/cancellation")
                                        .hasAnyRole("EMPLOYEE","OWNER","CUSTOMER")
                                        .requestMatchers(HttpMethod.GET, "/api/appointments/*/history")
                                        .hasRole("EMPLOYEE")

                                        // Appointment availability
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/appointments/availability",
                                                "/api/appointments/availability/services")
                                        .hasAnyRole("CUSTOMER", "EMPLOYEE", "OWNER")

                                        // Appointment viewing
                                        .requestMatchers(
                                                HttpMethod.GET,
                                                "/api/appointments/*")
                                        .hasAnyRole("CUSTOMER", "EMPLOYEE", "OWNER")
                                        .requestMatchers(HttpMethod.GET, "/api/appointments")
                                        .hasRole("CUSTOMER")

                                        .requestMatchers(HttpMethod.POST, "/api/appointments")
                                        .hasAnyRole("CUSTOMER", "EMPLOYEE", "OWNER")

                                        // Appointment modification
                                        .requestMatchers(HttpMethod.PUT, "/api/appointments/*")
                                        .hasAnyRole("CUSTOMER", "EMPLOYEE", "OWNER")

                                        // Appointment cancellation
                                        .requestMatchers(HttpMethod.DELETE, "/api/appointments/*")
                                        .hasAnyRole("CUSTOMER", "EMPLOYEE", "OWNER")

                                        // Deny unrecognized endpoints
                                        .anyRequest()
                                        .denyAll())
                .addFilterBefore(
                        new FirebaseAuthenticationFilter(firebaseAuth),
                        UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
