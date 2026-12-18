package com.eathub.common.service;

import com.eathub.common.entity.Admin;
import com.eathub.common.entity.Chef;
import com.eathub.common.entity.ChefAddress;
import com.eathub.common.entity.ChefLegalProfile;
import com.eathub.common.entity.HomeFoodProvider;
import com.eathub.common.entity.HomeFoodAddress;
import com.eathub.common.entity.HomeFoodLegalProfile;
import com.eathub.common.entity.Restaurant;
import com.eathub.common.entity.RestaurantAddress;
import com.eathub.common.entity.RestaurantLegalProfile;
import com.eathub.common.entity.User;
import com.eathub.common.entity.UserRole;
import com.eathub.common.repository.AdminRepository;
import com.eathub.common.repository.ChefLegalProfileRepository;
import com.eathub.common.repository.ChefRepository;
import com.eathub.common.repository.HomeFoodLegalProfileRepository;
import com.eathub.common.repository.HomeFoodProviderRepository;
import com.eathub.common.repository.RestaurantLegalProfileRepository;
import com.eathub.common.repository.RestaurantRepository;
import com.eathub.common.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DataMigrationService {

    private final RestaurantRepository restaurantRepository;
    private final ChefRepository chefRepository;
    private final HomeFoodProviderRepository homeFoodProviderRepository;
    private final com.eathub.common.repository.MenuItemRepository menuItemRepository;
    private final com.eathub.common.repository.ChefServiceRepository chefServiceRepository;
    private final com.eathub.common.repository.RestaurantAddressRepository restaurantAddressRepository;
    private final com.eathub.common.repository.HomeFoodAddressRepository homeFoodAddressRepository;
    private final com.eathub.common.repository.ChefAddressRepository chefAddressRepository;
    private final RestaurantLegalProfileRepository restaurantLegalProfileRepository;
    private final HomeFoodLegalProfileRepository homeFoodLegalProfileRepository;
    private final ChefLegalProfileRepository chefLegalProfileRepository;
    private final ImageStorageService imageStorageService;
    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void runMigrations() {
        try {
            ensureDefaultAdminAccount();
        } catch (Exception e) {
            System.err.println("Admin seed warning: " + e.getMessage());
        }
        try {
            migrateBase64Images();
        } catch (Exception e) {
            System.err.println("Image migration warning: " + e.getMessage());
        }
        try {
            migrateMissingCoordinates();
        } catch (Exception e) {
            System.err.println("Coordinate migration warning: " + e.getMessage());
        }
    }

    @Transactional
    public void ensureDefaultAdminAccount() {
        User adminUser = userRepository.findByEmail(AuthService.ADMIN_EMAIL).orElse(null);
        if (adminUser == null) {
            adminUser = User.builder()
                    .email(AuthService.ADMIN_EMAIL)
                    .name("EatHub Admin")
                    .password(passwordEncoder.encode(AuthService.ADMIN_DEFAULT_PASSWORD))
                    .role(UserRole.ADMIN)
                    .build();
            adminUser = userRepository.save(adminUser);
        } else {
            boolean updated = false;
            if (adminUser.getRole() != UserRole.ADMIN) {
                adminUser.setRole(UserRole.ADMIN);
                updated = true;
            }
            if (adminUser.getName() == null || adminUser.getName().isBlank()) {
                adminUser.setName("EatHub Admin");
                updated = true;
            }
            if (adminUser.getPassword() == null || !passwordEncoder.matches(AuthService.ADMIN_DEFAULT_PASSWORD, adminUser.getPassword())) {
                adminUser.setPassword(passwordEncoder.encode(AuthService.ADMIN_DEFAULT_PASSWORD));
                updated = true;
            }
            if (updated) {
                adminUser = userRepository.save(adminUser);
            }
        }

        User finalAdminUser = adminUser;
        if (adminRepository.findByUser_Id(finalAdminUser.getId()).isEmpty()) {
            adminRepository.save(Admin.builder()
                    .user(finalAdminUser)
                    .privileges("SUPER_ADMIN")
                    .build());
        }
    }

    @Transactional
    public void migrateBase64Images() {
        // Migrate Restaurants (targeted query avoids full-table scans on clean startups)
        List<Restaurant> restaurants = restaurantRepository.findWithUnmigratedImages();
        boolean resUpdated = false;
        for (Restaurant r : restaurants) {
            boolean updated = false;
            if (r.getImageId() != null && r.getImageId().startsWith("data:image/")) {
                r.setImageId(imageStorageService.storeImageIfBase64(r.getImageId()));
                updated = true;
            } else if (r.getImageId() != null && r.getImageId().contains("/uploads/images/")
                    && !r.getImageId().contains("/api/uploads/images/")) {
                r.setImageId(r.getImageId().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (r.getCoverImageId() != null && r.getCoverImageId().startsWith("data:image/")) {
                r.setCoverImageId(imageStorageService.storeImageIfBase64(r.getCoverImageId()));
                updated = true;
            } else if (r.getCoverImageId() != null && r.getCoverImageId().contains("/uploads/images/")
                    && !r.getCoverImageId().contains("/api/uploads/images/")) {
                r.setCoverImageId(r.getCoverImageId().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (updated) {
                restaurantRepository.save(r);
                resUpdated = true;
            }
        }
        if (resUpdated)
            System.out.println("Migrated restaurant images.");

        // Migrate Menu Items
        List<com.eathub.common.entity.MenuItem> menuItems = menuItemRepository.findWithUnmigratedImages();
        boolean miUpdated = false;
        for (com.eathub.common.entity.MenuItem mi : menuItems) {
            if (mi.getImageId() != null && mi.getImageId().startsWith("data:image/")) {
                mi.setImageId(imageStorageService.storeImageIfBase64(mi.getImageId()));
                menuItemRepository.save(mi);
                miUpdated = true;
            } else if (mi.getImageId() != null && mi.getImageId().contains("/uploads/images/")
                    && !mi.getImageId().contains("/api/uploads/images/")) {
                mi.setImageId(mi.getImageId().replace("/uploads/images/", "/api/uploads/images/"));
                menuItemRepository.save(mi);
                miUpdated = true;
            }
        }
        if (miUpdated)
            System.out.println("Migrated menu item images.");

        // Migrate Chef Services
        List<com.eathub.common.entity.ChefService> chefServices = chefServiceRepository.findWithUnmigratedImages();
        boolean csUpdated = false;
        for (com.eathub.common.entity.ChefService cs : chefServices) {
            if (cs.getImageId() != null && cs.getImageId().startsWith("data:image/")) {
                cs.setImageId(imageStorageService.storeImageIfBase64(cs.getImageId()));
                chefServiceRepository.save(cs);
                csUpdated = true;
            } else if (cs.getImageId() != null && cs.getImageId().contains("/uploads/images/")
                    && !cs.getImageId().contains("/api/uploads/images/")) {
                cs.setImageId(cs.getImageId().replace("/uploads/images/", "/api/uploads/images/"));
                chefServiceRepository.save(cs);
                csUpdated = true;
            }
        }
        if (csUpdated)
            System.out.println("Migrated chef service images.");

        // Migrate Home Foods
        List<HomeFoodProvider> homeFoods = homeFoodProviderRepository.findWithUnmigratedImages();
        boolean hfUpdated = false;
        for (HomeFoodProvider h : homeFoods) {
            boolean updated = false;
            if (h.getImageId() != null && h.getImageId().startsWith("data:image/")) {
                h.setImageId(imageStorageService.storeImageIfBase64(h.getImageId()));
                updated = true;
            } else if (h.getImageId() != null && h.getImageId().contains("/uploads/images/")
                    && !h.getImageId().contains("/api/uploads/images/")) {
                h.setImageId(h.getImageId().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (h.getCoverImageId() != null && h.getCoverImageId().startsWith("data:image/")) {
                h.setCoverImageId(imageStorageService.storeImageIfBase64(h.getCoverImageId()));
                updated = true;
            } else if (h.getCoverImageId() != null && h.getCoverImageId().contains("/uploads/images/")
                    && !h.getCoverImageId().contains("/api/uploads/images/")) {
                h.setCoverImageId(h.getCoverImageId().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (updated) {
                homeFoodProviderRepository.save(h);
                hfUpdated = true;
            }
        }
        if (hfUpdated)
            System.out.println("Migrated home food images.");

        // Migrate Chefs
        List<Chef> chefs = chefRepository.findWithUnmigratedImages();
        boolean chefUpdated = false;
        for (Chef c : chefs) {
            boolean updated = false;
            if (c.getAvatarUrl() != null && c.getAvatarUrl().startsWith("data:image/")) {
                c.setAvatarUrl(imageStorageService.storeImageIfBase64(c.getAvatarUrl()));
                updated = true;
            } else if (c.getAvatarUrl() != null && c.getAvatarUrl().contains("/uploads/images/")
                    && !c.getAvatarUrl().contains("/api/uploads/images/")) {
                c.setAvatarUrl(c.getAvatarUrl().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (c.getCoverImageId() != null && c.getCoverImageId().startsWith("data:image/")) {
                c.setCoverImageId(imageStorageService.storeImageIfBase64(c.getCoverImageId()));
                updated = true;
            } else if (c.getCoverImageId() != null && c.getCoverImageId().contains("/uploads/images/")
                    && !c.getCoverImageId().contains("/api/uploads/images/")) {
                c.setCoverImageId(c.getCoverImageId().replace("/uploads/images/", "/api/uploads/images/"));
                updated = true;
            }
            if (updated) {
                chefRepository.save(c);
                chefUpdated = true;
            }
        }
        if (chefUpdated)
            System.out.println("Migrated chef images.");

        // Migrate Base64 documents stored in Legal Profiles
        for (RestaurantLegalProfile lp : restaurantLegalProfileRepository.findWithBase64Documents()) {
            if (lp.getFssaiDocumentUrl() != null && lp.getFssaiDocumentUrl().startsWith("data:")) {
                lp.setFssaiDocumentUrl(imageStorageService.storeImageIfBase64(lp.getFssaiDocumentUrl()));
                restaurantLegalProfileRepository.save(lp);
            }
        }
        for (HomeFoodLegalProfile lp : homeFoodLegalProfileRepository.findWithBase64Documents()) {
            boolean updated = false;
            if (lp.getIdProofUrl() != null && lp.getIdProofUrl().startsWith("data:")) {
                lp.setIdProofUrl(imageStorageService.storeImageIfBase64(lp.getIdProofUrl()));
                updated = true;
            }
            if (lp.getHygieneCertificateUrl() != null && lp.getHygieneCertificateUrl().startsWith("data:")) {
                lp.setHygieneCertificateUrl(imageStorageService.storeImageIfBase64(lp.getHygieneCertificateUrl()));
                updated = true;
            }
            if (lp.getMenuUrl() != null && lp.getMenuUrl().startsWith("data:")) {
                lp.setMenuUrl(imageStorageService.storeImageIfBase64(lp.getMenuUrl()));
                updated = true;
            }
            if (updated) {
                homeFoodLegalProfileRepository.save(lp);
            }
        }
        for (ChefLegalProfile lp : chefLegalProfileRepository.findWithBase64Documents()) {
            boolean updated = false;
            if (lp.getIdProofUrl() != null && lp.getIdProofUrl().startsWith("data:")) {
                lp.setIdProofUrl(imageStorageService.storeImageIfBase64(lp.getIdProofUrl()));
                updated = true;
            }
            if (lp.getFoodSafetyCertUrl() != null && lp.getFoodSafetyCertUrl().startsWith("data:")) {
                lp.setFoodSafetyCertUrl(imageStorageService.storeImageIfBase64(lp.getFoodSafetyCertUrl()));
                updated = true;
            }
            if (lp.getCulinaryDiplomaUrl() != null && lp.getCulinaryDiplomaUrl().startsWith("data:")) {
                lp.setCulinaryDiplomaUrl(imageStorageService.storeImageIfBase64(lp.getCulinaryDiplomaUrl()));
                updated = true;
            }
            if (updated) {
                chefLegalProfileRepository.save(lp);
            }
        }
    }

    @Transactional
    public void migrateMissingCoordinates() {
        // Migrate Restaurants (only rows missing coordinates)
        try {
            List<Restaurant> restaurants = restaurantRepository.findWithMissingCoordinates();
            for (Restaurant r : restaurants) {
                try {
                    RestaurantAddress addr = r.getAddress();
                    boolean isNew = false;
                    if (addr == null) {
                        addr = new RestaurantAddress();
                        addr.setRestaurant(r);
                        addr.setCity("Anantapur");
                        addr.setState("Andhra Pradesh");
                        addr.setCountry("India");
                        isNew = true;
                    }
                    if (addr.getLatitude() == null || addr.getLongitude() == null) {
                        double[] coords = resolveCityCoordinates(addr.getCity(),
                                r.getId() != null ? r.getId().hashCode() : 0);
                        addr.setLatitude(coords[0]);
                        addr.setLongitude(coords[1]);
                        restaurantAddressRepository.save(addr);
                        if (isNew) {
                            r.setAddress(addr);
                            restaurantRepository.save(r);
                        }
                    }
                } catch (Exception ex) {
                    System.err.println(
                            "Failed to migrate coordinates for restaurant " + r.getId() + ": " + ex.getMessage());
                }
            }
        } catch (Exception ex) {
            System.err.println("Restaurant coordinate migration error: " + ex.getMessage());
        }

        // Migrate Home Foods
        try {
            List<HomeFoodProvider> homeFoods = homeFoodProviderRepository.findWithMissingCoordinates();
            for (HomeFoodProvider h : homeFoods) {
                try {
                    HomeFoodAddress addr = h.getAddress();
                    boolean isNew = false;
                    if (addr == null) {
                        addr = new HomeFoodAddress();
                        addr.setHomeFoodProvider(h);
                        addr.setCity("Anantapur");
                        addr.setState("Andhra Pradesh");
                        addr.setCountry("India");
                        isNew = true;
                    }
                    if (addr.getLatitude() == null || addr.getLongitude() == null) {
                        double[] coords = resolveCityCoordinates(addr.getCity(),
                                h.getId() != null ? h.getId().hashCode() : 0);
                        addr.setLatitude(coords[0]);
                        addr.setLongitude(coords[1]);
                        homeFoodAddressRepository.save(addr);
                        if (isNew) {
                            h.setAddress(addr);
                            homeFoodProviderRepository.save(h);
                        }
                    }
                } catch (Exception ex) {
                    System.err.println(
                            "Failed to migrate coordinates for home food " + h.getId() + ": " + ex.getMessage());
                }
            }
        } catch (Exception ex) {
            System.err.println("Home food coordinate migration error: " + ex.getMessage());
        }

        // Migrate Chefs
        try {
            List<Chef> chefs = chefRepository.findWithMissingCoordinates();
            for (Chef c : chefs) {
                try {
                    ChefAddress addr = c.getAddress();
                    boolean isNew = false;
                    if (addr == null) {
                        addr = new ChefAddress();
                        addr.setChef(c);
                        addr.setCity("Anantapur");
                        addr.setState("Andhra Pradesh");
                        addr.setCountry("India");
                        isNew = true;
                    }
                    if (addr.getLatitude() == null || addr.getLongitude() == null) {
                        double[] coords = resolveCityCoordinates(addr.getCity(),
                                c.getId() != null ? c.getId().hashCode() : 0);
                        addr.setLatitude(coords[0]);
                        addr.setLongitude(coords[1]);
                        chefAddressRepository.save(addr);
                        if (isNew) {
                            c.setAddress(addr);
                            chefRepository.save(c);
                        }
                    }
                } catch (Exception ex) {
                    System.err.println("Failed to migrate coordinates for chef " + c.getId() + ": " + ex.getMessage());
                }
            }
        } catch (Exception ex) {
            System.err.println("Chef coordinate migration error: " + ex.getMessage());
        }

        System.out.println("Coordinate data migration completed.");
    }

    public static double[] resolveCityCoordinates(String city, int offsetSeed) {
        double baseLat;
        double baseLng;
        String c = city != null ? city.trim().toLowerCase() : "";

        if (c.contains("hyderabad") || c.contains("hyd")) {
            baseLat = 17.3850;
            baseLng = 78.4867;
        } else if (c.contains("bangalore") || c.contains("bengaluru") || c.contains("blr")) {
            baseLat = 12.9716;
            baseLng = 77.5946;
        } else if (c.contains("chennai") || c.contains("madras")) {
            baseLat = 13.0827;
            baseLng = 80.2707;
        } else if (c.contains("mumbai") || c.contains("bombay")) {
            baseLat = 19.0760;
            baseLng = 72.8777;
        } else if (c.contains("delhi") || c.contains("noida") || c.contains("gurgaon")) {
            baseLat = 28.6139;
            baseLng = 77.2090;
        } else if (c.contains("newyork") || c.contains("new york") || c.contains("ny")) {
            baseLat = 40.7128;
            baseLng = -74.0060;
        } else {
            // Default center is Anantapur (ATP, Gandinagar, etc.)
            baseLat = 14.6819;
            baseLng = 77.6006;
        }

        int seed = Math.abs(offsetSeed);
        double angle = (seed % 360) * (Math.PI / 180.0);
        // Distribute distances so some are close (0.8km - 4.5km: 5km radius),
        // some medium (5.5km - 9.5km: 10km radius), some further (11km - 18km: 20km
        // radius)
        double[] distanceBrackets = { 0.9, 1.8, 2.7, 3.5, 4.2, 5.8, 7.3, 8.9, 12.5, 16.0 };
        double distKm = distanceBrackets[seed % distanceBrackets.length];

        double latOffset = (distKm * Math.cos(angle)) / 111.0;
        double lngOffset = (distKm * Math.sin(angle)) / (111.0 * Math.cos(Math.toRadians(baseLat)));

        return new double[] {
                Math.round((baseLat + latOffset) * 100000.0) / 100000.0,
                Math.round((baseLng + lngOffset) * 100000.0) / 100000.0
        };
    }
}
