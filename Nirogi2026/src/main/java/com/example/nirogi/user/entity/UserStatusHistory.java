package com.example.nirogi.user.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import javax.persistence.*;
import java.time.LocalDateTime;

/**
 * Audit trail of user active/disabled status changes. A row is written when a user
 * is created (initial ACTIVE) and whenever the status flips (e.g. disable).
 */
@Entity
@Table(
        name = "user_status_history",
        indexes = @Index(name = "idx_status_hist_user", columnList = "userId")
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long userId;

    /** Previous active flag; null for the initial record at creation. */
    private Boolean oldActive;

    private Boolean newActive;

    /** Id of the user who made the change. */
    private Long changedBy;

    private String reason;

    private LocalDateTime changedAt;
}
