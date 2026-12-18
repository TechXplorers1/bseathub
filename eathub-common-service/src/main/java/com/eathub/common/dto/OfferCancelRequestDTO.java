package com.eathub.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OfferCancelRequestDTO {
    private String reason;
    private String announcementTitle;
    private String announcementMessage;
    private Boolean notifyUsers;
    private String audience;
}
