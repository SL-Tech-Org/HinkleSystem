package org.sltech.hinkle.services.DataAccessLayer;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "offered_services")
@Setter
@Getter
@AllArgsConstructor
@NoArgsConstructor
public class Service {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "service_id")
    private UUID id;

    private String name;

    private String summary;

    private String description;

    private boolean active = true;

    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    @ElementCollection
    @CollectionTable(
            name = "service_inclusions",
            joinColumns = @JoinColumn(name = "service_id")
    )
    @Column(name = "inclusion")
    private List<String> inclusions = new ArrayList<>();
}