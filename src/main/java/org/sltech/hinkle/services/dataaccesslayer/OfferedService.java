package org.sltech.hinkle.services.dataaccesslayer;

import jakarta.persistence.*;

import java.util.UUID;


@Entity
@Table(name = "service")
public class OfferedService {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "service_id")
    private UUID id;


    @Column(length = 100)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "min_duration")
    private Integer minDuration;

    @Column(name = "max_duration")
    private Integer maxDuration;

    @Column(name = "service_status", length = 20)
    private String serviceStatus;

    protected OfferedService() {
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }
    public String getDescription() {
        return description;
    }
}