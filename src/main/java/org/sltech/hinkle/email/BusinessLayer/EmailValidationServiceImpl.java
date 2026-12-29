package org.sltech.hinkle.email.BusinessLayer;

import org.springframework.stereotype.Service;

import javax.naming.Context;
import javax.naming.NameNotFoundException;
import javax.naming.NamingException;
import javax.naming.directory.Attribute;
import javax.naming.directory.Attributes;
import javax.naming.directory.DirContext;
import javax.naming.directory.InitialDirContext;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.IDN;
import java.util.Hashtable;
import java.util.Locale;

@Service
public class EmailValidationServiceImpl implements EmailValidationService {

    @Override
    public boolean hasMailDomain(String email) {

        if (email == null || email.isBlank()) {
            return false;
        }

        int atIndex = email.lastIndexOf('@');

        if (atIndex <= 0 || atIndex == email.length() - 1) {
            return false;
        }

        String domain;

        try {
            domain = IDN.toASCII(email.substring(atIndex + 1),
                    IDN.USE_STD3_ASCII_RULES
            ).toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException exception) {
            return false;
        }

        if (!domain.contains(".") || domain.endsWith(".") || domain.length() > 253) {
            return false;
        }

        Hashtable<String, String> environment = new Hashtable<>();

        environment.put(Context.INITIAL_CONTEXT_FACTORY, "com.sun.jndi.dns.DnsContextFactory");

        environment.put(Context.PROVIDER_URL, "dns:");

        environment.put("com.sun.jndi.dns.timeout.initial", "1000");

        environment.put("com.sun.jndi.dns.timeout.retries", "2");

        DirContext context = null;

        try {
            context = createDnsContext(environment);

            Attributes attributes = context.getAttributes(
                    domain + ".",
                    new String[]{"MX"}
            );

            Attribute mxRecords = attributes.get("MX");

            if (mxRecords != null && mxRecords.size() > 0) {

                for (int i = 0; i < mxRecords.size(); i++) {
                    String record = mxRecords.get(i)
                            .toString().trim();

                    // Null MX: the domain does not accept email.
                    if (record.matches("\\d+\\s+\\.")) {
                        return false;
                    }
                }

                return true;
            }

            // Some domains use A or AAAA records as a fallback.
            Attributes fallback = context.getAttributes(
                    domain + ".",
                    new String[]{"A", "AAAA"}
            );

            return fallback.get("A") != null || fallback.get("AAAA") != null;

        } catch (NameNotFoundException exception) {
            return false;

        } catch (NamingException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email domain validation is temporarily unavailable"
            );

        } finally {
            if (context != null) {
                try {
                    context.close();
                } catch (NamingException ignored) {
                    // No further cleanup required.
                }
            }
        }
    }

    DirContext createDnsContext(
            Hashtable<String, String> environment
    ) throws NamingException {
        return new InitialDirContext(environment);
    }
}
