package com.eathub.common.tdd;

import com.eathub.common.dto.*;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import com.eathub.common.service.ChefManagementService;
import com.eathub.common.service.HomeFoodService;
import com.eathub.common.service.ImageStorageService;
import com.eathub.common.service.RestaurantService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("BRD FR-09.3 & NFR-01/02/03: Partner Integrity, PII Protection & Schema Parity TDD")
class PartnerAndCatalogIntegrityBrdTddTest {

    @Mock private RestaurantRepository restaurantRepository;
    @Mock private RestaurantAddressRepository restaurantAddressRepository;
    @Mock private RestaurantLegalProfileRepository restaurantLegalProfileRepository;
    @Mock private UserRepository userRepository;
    @Mock private MenuCategoryRepository menuCategoryRepository;
    @Mock private MenuItemRepository menuItemRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private ImageStorageService imageStorageService;

    @InjectMocks
    private RestaurantService restaurantService;

    @Mock private HomeFoodProviderRepository homeFoodRepository;
    @Mock private HomeFoodAddressRepository homeFoodAddressRepository;
    @Mock private HomeFoodLegalProfileRepository homeFoodLegalProfileRepository;

    @InjectMocks
    private HomeFoodService homeFoodService;

    @Mock private ChefRepository chefRepository;
    @Mock private ChefServiceRepository chefServiceRepository;
    @Mock private ChefAddressRepository chefAddressRepository;
    @Mock private ChefLegalProfileRepository chefLegalProfileRepository;

    @InjectMocks
    private ChefManagementService chefManagementService;

    @Test
    @DisplayName("BRD-NFR-01 [CRITICAL TDD]: Public restaurant detail slug endpoint must not expose bank account, PAN, or GST")
    void tc_nfr01_restaurantPublicDetail_omitsSensitiveBankAndKycFields() {
        User owner = User.builder().id("o-1").name("Owner").phone("+919999999999").build();
        RestaurantLegalProfile legal = RestaurantLegalProfile.builder()
                .bankAccountNumber("90909090909090")
                .panNumber("ABCDE1234F")
                .gstNumber("22AAAAA0000A1Z5")
                .fssaiLicenseNumber("10021042001984")
                .build();
        Restaurant r = Restaurant.builder()
                .id("rest-1")
                .name("Restaurant1")
                .slug("restaurant-1")
                .owner(owner)
                .legalProfile(legal)
                .isOpen(true)
                .build();

        when(restaurantRepository.findBySlug("restaurant-1")).thenReturn(Optional.of(r));
        when(menuCategoryRepository.findByRestaurantIdWithItems("rest-1")).thenReturn(List.of());

        RestaurantResponseDTO dto = restaurantService.getRestaurantBySlug("restaurant-1");

        assertAll(
                () -> assertNull(dto.getBankAccountNumber(), "BRD-NFR-01 violation: Public slug response exposed bankAccountNumber"),
                () -> assertNull(dto.getPanNumber(), "BRD-NFR-01 violation: Public slug response exposed panNumber"),
                () -> assertNull(dto.getGstNumber(), "BRD-NFR-01 violation: Public slug response exposed gstNumber")
        );
    }

    @Test
    @DisplayName("BRD-FR-09.3 [CRITICAL TDD]: Restaurant registration must never create dummy user with plaintext 'default_pass'")
    void tc_fr09_3_restaurantRegister_neverCreatesPlaintextDefaultPassUser() {
        when(userRepository.findById("missing-owner")).thenReturn(Optional.empty());
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(restaurantRepository.save(any(Restaurant.class))).thenAnswer(inv -> {
            Restaurant saved = inv.getArgument(0);
            saved.setId("r-new");
            return saved;
        });

        RestaurantCreateRequestDTO dto = new RestaurantCreateRequestDTO();
        dto.setOwnerId("missing-owner");
        dto.setName("Fake");
        dto.setSlug("fake-slug");

        assertThrows(RuntimeException.class, () -> restaurantService.registerRestaurant(dto),
                "BRD-FR-09.3 violation: registerRestaurant created a dummy user with plaintext 'default_pass' instead of rejecting unknown ownerId");
    }

    @Test
    @DisplayName("BRD-FR-09.3 [MAJOR TDD]: Setting Home Food operationalStatus='CLOSED' keeps store active in catalog as Closed")
    void tc_fr09_3_homeFoodClosingKitchenMustKeepStoreDiscoverable() {
        User owner = User.builder().id("u-hf").name("Kitchen").build();
        HomeFoodProvider hf = HomeFoodProvider.builder().id("hf-1").brandName("HF").owner(owner).isActive(true).build();
        when(homeFoodRepository.findByIdWithDetails("hf-1")).thenReturn(Optional.of(hf));
        when(homeFoodRepository.save(any(HomeFoodProvider.class))).thenAnswer(inv -> inv.getArgument(0));
        when(menuCategoryRepository.findByHomeFoodIdWithItems("hf-1")).thenReturn(List.of());

        HomeFoodProfileUpdateDTO update = new HomeFoodProfileUpdateDTO();
        update.setOperationalStatus("CLOSED");

        HomeFoodResponseDTO res = homeFoodService.updateProfile("hf-1", update);
        assertTrue(Boolean.TRUE.equals(res.getIsActive()),
                "BRD-FR-09.3 violation: Setting operationalStatus=CLOSED set isActive=false, removing provider from public catalog");
    }

    @Test
    @DisplayName("BRD-FR-09.3 [MAJOR TDD]: First save of HomeFood legal profile returns populated legal fields")
    void tc_fr09_3_homeFoodUpdateLegal_returnsPopulatedFieldsOnFirstSave() {
        HomeFoodProvider hf = HomeFoodProvider.builder().id("hf-1").brandName("HF").legalProfile(null).build();
        when(homeFoodRepository.findByIdWithDetails("hf-1")).thenReturn(Optional.of(hf));
        when(homeFoodLegalProfileRepository.findByHomeFoodProvider_Id("hf-1")).thenReturn(Optional.empty());
        when(homeFoodLegalProfileRepository.save(any(HomeFoodLegalProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        HomeFoodProfileUpdateDTO dto = new HomeFoodProfileUpdateDTO();
        dto.setBankName("SBI");
        dto.setPanNumber("ABCDE1234F");

        HomeFoodResponseDTO res = homeFoodService.updateLegal("hf-1", dto);
        assertEquals("SBI", res.getBankName(),
                "BRD-FR-09.3 violation: updateLegal did not attach saved legalProfile before mapping response DTO");
    }

    @Test
    @DisplayName("BRD-FR-09.3 [MAJOR TDD]: First save of Chef address returns populated city on response DTO")
    void tc_fr09_3_chefUpdateAddress_returnsPopulatedCityOnFirstSave() {
        Chef chef = Chef.builder().id("chef-1").name("Chef 1").address(null).build();
        when(chefRepository.findByIdWithDetails("chef-1")).thenReturn(Optional.of(chef));
        when(chefAddressRepository.findByChef_Id("chef-1")).thenReturn(Optional.empty());
        when(chefAddressRepository.save(any(ChefAddress.class))).thenAnswer(inv -> inv.getArgument(0));

        ChefProfileUpdateDTO dto = new ChefProfileUpdateDTO();
        dto.setCity("Bengaluru");

        ChefResponseDTO res = chefManagementService.updateAddress("chef-1", dto);
        assertEquals("Bengaluru", res.getCity(),
                "BRD-FR-09.3 violation: updateAddress did not attach saved address before mapping ChefResponseDTO");
    }

    @Test
    @DisplayName("BRD-NFR-02 [MAJOR TDD]: ImageStorageService must not hardcode localhost:8085 URLs or save SVG as .jpg")
    void tc_nfr02_imageStorage_neverPersistsHardcodedLocalhostOrSvgAsJpg() throws Exception {
        String source = Files.readString(Path.of("src/main/java/com/eathub/common/service/ImageStorageService.java"));
        assertAll(
                () -> assertFalse(source.contains("http://localhost:8085"),
                        "BRD-NFR-02 violation: ImageStorageService persists hardcoded http://localhost:8085 URLs"),
                () -> assertTrue(source.contains("svg") && !source.contains("data:image/") || source.contains("svg+xml"),
                        "BRD-NFR-02 violation: ImageStorageService fails to reject or type-check data:image/svg+xml payloads (saved as .jpg)")
        );
    }

    @Test
    @DisplayName("BRD-NFR-03 [CRITICAL TDD]: Liquibase changelog must create notifications table before indexing it")
    void tc_nfr03_liquibaseMasterSql_createsNotificationsTableBeforeIndex() throws Exception {
        String sql = Files.readString(Path.of("src/main/resources/db/changelog/db.changelog-master.sql"));
        int createNotifications = sql.indexOf("CREATE TABLE IF NOT EXISTS notifications");
        int createIndexNotifications = sql.indexOf("idx_notifications_user_created");
        assertTrue(createNotifications >= 0 && createNotifications < createIndexNotifications,
                "BRD-NFR-03 violation: db.changelog-master.sql indexes notifications before creating notifications table (crashes clean DB startup)");

        String appYml = Files.readString(Path.of("src/main/resources/application.yml"));
        String mainJava = Files.readString(Path.of("src/main/java/com/eathub/common/EathubCommonApplication.java"));
        boolean mismatchedTimezone = appYml.contains("Asia/Kolkata") && mainJava.contains("TimeZone.getTimeZone(\"UTC\")");
        assertFalse(mismatchedTimezone,
                "BRD-NFR-03 violation: JDBC URL forces Asia/Kolkata while JVM defaults to UTC, skewing DB vs Java timestamps by 5h30m");
    }
}
