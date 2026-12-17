package com.eathub.common.controller;

import com.eathub.common.dto.ChefResponseDTO;
import com.eathub.common.dto.HomeFoodResponseDTO;
import com.eathub.common.dto.MenuItemDTO;
import com.eathub.common.dto.RestaurantResponseDTO;
import com.eathub.common.entity.Chef;
import com.eathub.common.entity.HomeFoodProvider;
import com.eathub.common.entity.MenuItem;
import com.eathub.common.entity.Offer;
import com.eathub.common.entity.Restaurant;
import com.eathub.common.repository.ChefRepository;
import com.eathub.common.repository.HomeFoodProviderRepository;
import com.eathub.common.repository.MenuItemRepository;
import com.eathub.common.repository.RestaurantRepository;
import com.eathub.common.service.ChefManagementService;
import com.eathub.common.service.DataMigrationService;
import com.eathub.common.service.HomeFoodService;
import com.eathub.common.service.MenuService;
import com.eathub.common.service.RestaurantService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/v1/discovery")
@RequiredArgsConstructor
public class DiscoveryController {

    private final MenuItemRepository menuItemRepository;
    private final ChefRepository chefRepository;
    private final RestaurantRepository restaurantRepository;
    private final HomeFoodProviderRepository homeFoodRepository;
    private final RestaurantService restaurantService;
    private final HomeFoodService homeFoodService;
    private final ChefManagementService chefManagementService;
    private final MenuService menuService;

    @GetMapping("/category/{title}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getProvidersByCategory(@PathVariable String title) {
        try {
            String searchTitle = title.trim();
            List<Restaurant> rawRestaurants = menuItemRepository.findRestaurantsByCategory(searchTitle);
            List<HomeFoodProvider> rawHomeFoods = menuItemRepository.findHomeFoodProvidersByCategory(searchTitle);
            List<MenuItem> rawItems = menuItemRepository.findMenuItemsByCategory(searchTitle);
            List<ChefResponseDTO> chefs = chefRepository.findChefsByCategorySummary(searchTitle).stream()
                    .map(chefManagementService::mapSummaryProjectionToDTO)
                    .collect(Collectors.toList());

            List<RestaurantResponseDTO> restaurants = rawRestaurants.stream()
                    .map(restaurantService::mapSummaryEntityToDTO)
                    .collect(Collectors.toList());

            List<HomeFoodResponseDTO> homeFoods = rawHomeFoods.stream()
                    .map(homeFoodService::mapSummaryEntityToDTO)
                    .collect(Collectors.toList());

            List<MenuItemDTO> items = rawItems.stream()
                    .filter(item -> item.getStatus() == null || !"Out of Stock".equalsIgnoreCase(item.getStatus().trim()))
                    .map(menuService::mapToDTO)
                    .collect(Collectors.toList());

            Map<String, Object> response = new HashMap<>();
            response.put("restaurants", restaurants);
            response.put("homeFoods", homeFoods);
            response.put("items", items);
            response.put("chefs", chefs);
            response.put("categoryName", searchTitle);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            System.err.println("Discovery Error: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/search")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> searchCatalog(@RequestParam("q") String q) {
        String query = q != null ? q.trim() : "";
        if (query.isEmpty()) {
            return ResponseEntity.ok(Map.of("items", List.of()));
        }
        List<MenuItemDTO> items = menuItemRepository
                .searchCatalogItems(query, PageRequest.of(0, 24))
                .stream()
                .map(menuService::mapToDTO)
                .collect(Collectors.toList());
        return ResponseEntity.ok(Map.of("items", items));
    }

    @GetMapping("/popular-dishes")
    @Transactional(readOnly = true)
    public ResponseEntity<List<MenuItemDTO>> getPopularDishes() {
        List<MenuItemDTO> items = menuItemRepository
                .searchCatalogItems("", PageRequest.of(0, 12))
                .stream()
                .map(menuService::mapToDTO)
                .collect(Collectors.toList());
        return ResponseEntity.ok(items);
    }

    /**
     * Returns providers sorted by distance from the given lat/lng.
     * Providers without coordinates are included at the end with distance = null.
     * @param lat  User's latitude
     * @param lng  User's longitude
     * @param radius  Max radius in km (default 50)
     */
    @GetMapping("/nearby")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getNearbyProviders(
            @RequestParam double lat,
            @RequestParam double lng,
            @RequestParam(defaultValue = "50") double radius) {
        try {
            // Fetch all providers via service DTOs (already flattened with address fields)
            List<Map<String, Object>> restaurants = new ArrayList<>();
            restaurantRepository.findAllForDiscovery().forEach(r -> {
                Map<String, Object> item = new HashMap<>();
                item.put("id", r.getId());
                item.put("name", r.getName());
                item.put("slug", r.getSlug());
                item.put("type", "restaurant");
                item.put("cuisineType", r.getCuisine());
                item.put("rating", r.getRating());
                item.put("imageId", r.getImageId());
                item.put("avgDeliveryTime", r.getAvgDeliveryTime());
                item.put("isOpen", r.getIsOpen());
                item.put("businessModel", r.getBusinessModel());
                Double provLat = null, provLng = null;
                String city = null;
                if (r.getAddress() != null) {
                    provLat = r.getAddress().getLatitude();
                    provLng = r.getAddress().getLongitude();
                    city = r.getAddress().getCity();
                    item.put("city", city);
                    item.put("addressLine1", r.getAddress().getAddressLine1());
                }
                if (provLat == null || provLng == null) {
                    double[] fallback = DataMigrationService.resolveCityCoordinates(city, r.getId() != null ? r.getId().hashCode() : 0);
                    provLat = fallback[0];
                    provLng = fallback[1];
                }
                item.put("latitude", provLat);
                item.put("longitude", provLng);
                if (r.getOwner() != null) {
                    item.put("ownerId", r.getOwner().getId());
                }
                Double dist = (provLat != null && provLng != null) ? haversine(lat, lng, provLat, provLng) : null;
                item.put("distanceKm", dist);

                if (dist != null && dist <= radius) {
                    restaurants.add(item);
                }
            });
            restaurants.sort(Comparator.comparingDouble(m -> {
                Double d = (Double) m.get("distanceKm");
                return d == null ? Double.MAX_VALUE : d;
            }));

            List<Map<String, Object>> homeFoods = new ArrayList<>();
            homeFoodRepository.findAllForDiscovery().forEach(p -> {
                Map<String, Object> item = new HashMap<>();
                item.put("id", p.getId());
                item.put("name", p.getBrandName());
                item.put("slug", p.getSlug());
                item.put("type", "home-food");
                item.put("cuisineType", p.getFoodType());
                item.put("rating", p.getRating());
                item.put("imageId", p.getImageId());
                item.put("avgDeliveryTime", p.getAvgDeliveryTime());
                item.put("isOpen", p.getIsActive());
                item.put("deliveryAvailability", p.getDeliveryAvailability());
                Double provLat = null, provLng = null;
                String city = null;
                if (p.getAddress() != null) {
                    provLat = p.getAddress().getLatitude();
                    provLng = p.getAddress().getLongitude();
                    city = p.getAddress().getCity();
                    item.put("city", city);
                    item.put("addressLine1", p.getAddress().getAddressLine1());
                }
                if (provLat == null || provLng == null) {
                    double[] fallback = DataMigrationService.resolveCityCoordinates(city, p.getId() != null ? p.getId().hashCode() : 0);
                    provLat = fallback[0];
                    provLng = fallback[1];
                }
                item.put("latitude", provLat);
                item.put("longitude", provLng);
                if (p.getOwner() != null) {
                    item.put("ownerId", p.getOwner().getId());
                }
                Double dist = (provLat != null && provLng != null) ? haversine(lat, lng, provLat, provLng) : null;
                item.put("distanceKm", dist);

                if (dist != null && dist <= radius) {
                    homeFoods.add(item);
                }
            });
            homeFoods.sort(Comparator.comparingDouble(m -> {
                Double d = (Double) m.get("distanceKm");
                return d == null ? Double.MAX_VALUE : d;
            }));

            List<Map<String, Object>> chefs = new ArrayList<>();
            chefRepository.findAllForDiscovery().forEach(c -> {
                Map<String, Object> item = new HashMap<>();
                item.put("id", c.getId());
                item.put("name", c.getName());
                item.put("slug", c.getSlug());
                item.put("type", "chef");
                item.put("specialty", c.getSpecialty());
                item.put("rating", c.getRating());
                item.put("avatarUrl", c.getAvatarUrl());
                item.put("deliveryAvailability", c.getDeliveryAvailability());
                Double provLat = null, provLng = null;
                String city = null;
                if (c.getAddress() != null) {
                    provLat = c.getAddress().getLatitude();
                    provLng = c.getAddress().getLongitude();
                    city = c.getAddress().getCity();
                    item.put("city", city);
                }
                if (provLat == null || provLng == null) {
                    double[] fallback = DataMigrationService.resolveCityCoordinates(city, c.getId() != null ? c.getId().hashCode() : 0);
                    provLat = fallback[0];
                    provLng = fallback[1];
                }
                item.put("latitude", provLat);
                item.put("longitude", provLng);
                if (c.getOwner() != null) {
                    item.put("ownerId", c.getOwner().getId());
                }
                Double dist = (provLat != null && provLng != null) ? haversine(lat, lng, provLat, provLng) : null;
                item.put("distanceKm", dist);
                
                if (dist != null && dist <= radius) {
                    chefs.add(item);
                }
            });
            chefs.sort(Comparator.comparingDouble(m -> {
                Double d = (Double) m.get("distanceKm");
                return d == null ? Double.MAX_VALUE : d;
            }));

            Map<String, Object> response = new HashMap<>();
            response.put("restaurants", restaurants);
            response.put("homeFoods", homeFoods);
            response.put("chefs", chefs);
            response.put("userLat", lat);
            response.put("userLng", lng);
            response.put("radiusKm", radius);

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            System.err.println("Nearby Discovery Error: " + e.getMessage());
            return ResponseEntity.internalServerError().build();
        }
    }

    /** Haversine formula — returns distance in km */
    private double haversine(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
