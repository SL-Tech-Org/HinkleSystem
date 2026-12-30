package org.sltech.hinkle.email.BusinessLayer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import javax.naming.NameNotFoundException;
import javax.naming.NamingException;
import javax.naming.directory.BasicAttribute;
import javax.naming.directory.BasicAttributes;
import javax.naming.directory.DirContext;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.AdditionalMatchers.aryEq;

@ExtendWith(MockitoExtension.class)
class EmailValidationServiceTest {

    private static final String EMAIL = "customer@example.com";
    private static final String DOMAIN = "example.com.";

    @Mock
    private DirContext context;

    @Spy
    private EmailValidationServiceImpl service = new EmailValidationServiceImpl();

    // Happy paths

    @Test
    void acceptsDomainWithValidMxRecord() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(
                new BasicAttributes("MX", "10 mail.example.com.")
        );

        assertTrue(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void acceptsDomainWithMultipleMxRecords() throws NamingException {

        mockDnsContext();

        BasicAttribute mx = new BasicAttribute("MX");

        mx.add("10 mail1.example.com.");
        mx.add("20 mail2.example.com.");

        BasicAttributes attributes = new BasicAttributes();
        attributes.put(mx);

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(attributes);

        assertTrue(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void acceptsEmailWithUppercaseDomain() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(
                new BasicAttributes("MX", "10 mail.example.com.")
        );

        assertTrue(service.hasMailDomain("customer@EXAMPLE.COM"));

        verify(context).close();
    }

    @Test
    void convertsInternationalDomainToAscii() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq("xn--bcher-kva.de."),
                aryEq(new String[]{"MX"})
        )).thenReturn(
                new BasicAttributes("MX", "10 mail.example.com.")
        );

        assertTrue(service.hasMailDomain("customer@bücher.de"));

        verify(context).close();
    }

    @Test
    void acceptsDomainWithFallbackARecord() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(new BasicAttributes());

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"A", "AAAA"})
        )).thenReturn(
                new BasicAttributes("A", "192.0.2.10")
        );

        assertTrue(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void acceptsDomainWithFallbackAAAARecord() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(new BasicAttributes());

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"A", "AAAA"})
        )).thenReturn(
                new BasicAttributes("AAAA", "2001:db8::1")
        );

        assertTrue(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    // Negative paths

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {
            "",
            "   ",
            "invalid-email",
            "@example.com",
            "customer@",
            "customer@invalid_domain.com",
            "customer@localhost",
            "customer@example.com."
    })
    void rejectsInvalidEmailOrDomain(String email) {

        assertFalse(service.hasMailDomain(email));

        verifyNoInteractions(context);
    }

    @Test
    void rejectsDomainThatDoesNotAcceptEmail() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(
                new BasicAttributes("MX", "0 .")
        );

        assertFalse(service.hasMailDomain(EMAIL));

        verify(context).close();

        verify(context, never()).getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"A", "AAAA"})
        );
    }

    @Test
    void rejectsDomainWithoutAnyMailRecords() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(new BasicAttributes());

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"A", "AAAA"})
        )).thenReturn(new BasicAttributes());

        assertFalse(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void checksFallbackWhenMxAttributeIsEmpty() throws NamingException {

        mockDnsContext();

        BasicAttributes attributes = new BasicAttributes();
        attributes.put(new BasicAttribute("MX"));

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(attributes);

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"A", "AAAA"})
        )).thenReturn(new BasicAttributes());

        assertFalse(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void rejectsNonexistentDomain() throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenThrow(new NameNotFoundException());

        assertFalse(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    @Test
    void reportsUnavailableWhenDnsLookupFails()
            throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenThrow(new NamingException("DNS unavailable"));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.hasMailDomain(EMAIL)
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verify(context).close();
    }

    @Test
    void reportsUnavailableWhenDnsContextCannotBeCreated()
            throws NamingException {

        doThrow(new NamingException("DNS connection failed"))
                .when(service)
                .createDnsContext(any());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.hasMailDomain(EMAIL)
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verifyNoInteractions(context);
    }

    @Test
    void preservesValidationResultWhenClosingContextFails()
            throws NamingException {

        mockDnsContext();

        when(context.getAttributes(
                eq(DOMAIN),
                aryEq(new String[]{"MX"})
        )).thenReturn(
                new BasicAttributes("MX", "10 mail.example.com.")
        );

        doThrow(new NamingException("Unable to close context"))
                .when(context)
                .close();

        assertTrue(service.hasMailDomain(EMAIL));

        verify(context).close();
    }

    private void mockDnsContext() throws NamingException {
        doReturn(context)
                .when(service)
                .createDnsContext(any());
    }
}
