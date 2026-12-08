package org.sltech.hinkle.service.DataAccessLayer;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.MethodType;

class MethodTypeTest {
    @Test
    void supportsExactlyTheThreeAgreedMethods() {
        assertArrayEquals(
                new MethodType[] {
                    MethodType.BY_HAND, MethodType.BY_MACHINE, MethodType.NOT_APPLICABLE
                },
                MethodType.values());
        assertThrows(IllegalArgumentException.class, () -> MethodType.valueOf("INVALID"));
    }
}
