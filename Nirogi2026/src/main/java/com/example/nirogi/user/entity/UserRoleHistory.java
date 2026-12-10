package com.example.nirogi.user.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import javax.persistence.*;
import java.time.LocalDateTime;

/**
 * Audit trail of user role assignments / changes. A row is written when a user is
 * created (initial role) and whenever the role changes.
 */
@Entity
@Table(
        name = "user_role_history",
        indexes = @Index(name = "idx_role_hist_user", columnList = "userId")
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserRoleHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long userId;

    /** Previous role; null for the initial assignment at creation. */
    private String oldRole;

    private String newRole;

    /** Id of the user who made the change. */
    private Long changedBy;

    private LocalDateTime changedAt;
}
