package com.eathub.common.service;

import com.eathub.common.dto.MenuItemRequestDTO;
import com.eathub.common.dto.RestaurantCreateRequestDTO;
import com.eathub.common.dto.RestaurantProfileUpdateDTO;
import com.eathub.common.dto.RestaurantResponseDTO;
import com.eathub.common.dto.RestaurantSummaryProjection;
import com.eathub.common.dto.MenuCategoryDTO;
import com.eathub.common.entity.*;
import com.eathub.common.repository.*;
import lombok.RequiredArgsConstructor;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RestaurantService {

    private final RestaurantRepository restaurantRepository;
    private final RestaurantAddressRepository addressRepository;
    private final RestaurantLegalProfileRepository legalProfileRepository;
    private final UserRepository userRepository;
    private final MenuCategoryRepository menuCategoryRepository;
    private final MenuItemRepository menuItemRepository;
    private final OrderRepository orderRepository;
    private final ImageStorageService imageStorageService;

    // ── Fetch all (lightweight summary: NO menus, NO legal/base64 fields) ─
    @Transactional(readOnly = true)
    @Cacheable(value = "restaurants", unless = "#result == null || #result.isEmpty()")
    public List<RestaurantResponseDTO> getAllRestaurants() {
        return restaurantRepository.findAllForSummary()
                .stream()
                .map(this::mapSummaryToDTO)
                .collect(Collectors.toList());
    }

    // ── Fetch by slug (2-query eager detail without N+1) ──────────────────
    @Transactional(readOnly = true)
    @Cacheable(value = "restaurants", key = "#slug")
    public RestaurantResponseDTO getRestaurantBySlug(String slug) {
        Restaurant r = restaurantRepository.findBySlug(slug)
                .or(() -> restaurantRepository.findByIdWithDetails(slug))
                .orElseThrow(() -> new RuntimeException("Restaurant not found with slug or ID: " + slug));
        List<MenuCategory> categories = menuCategoryRepository.findByRestaurantIdWithItems(r.getId());
        return mapToResponseDTO(r, categories);
    }

    // ── Fetch by ID ───────────────────────────────────────────────────────
    @Transactional(readOnly = true)
    public RestaurantResponseDTO getRestaurantById(String id) {
        Restaurant r = restaurantRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new RuntimeException("Restaurant not found"));
        List<MenuCategory> categories = menuCategoryRepository.findByRestaurantIdWithItems(r.getId());
        return mapToResponseDTO(r, categories);
    }

    /** Returns the full profile for settings form pre-fill. */
    @Transactional(readOnly = true)
    public RestaurantResponseDTO getProfile(String restaurantId) {
        Restaurant restaurant = restaurantRepository.findByIdWithDetails(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));
        return mapToResponseDTO(restaurant, List.of());
    }

    /** SECTION 1: Update Core Profile (Name, Description, Cuisine, Images) */
    @Transactional
    @CacheEvict(value = "restaurants", allEntries = true)
    public RestaurantResponseDTO updateProfile(String restaurantId, RestaurantProfileUpdateDTO dto) {
        Restaurant r = restaurantRepository.findByIdWithDetails(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        if (dto.getName() != null && !dto.getName().isBlank())
            r.setName(dto.getName());
        if (dto.getDescription() != null)
            r.setDescription(dto.getDescription());
        if (dto.getCuisineType() != null)
            r.setCuisineType(dto.getCuisineType());
        if (dto.getRestaurantType() != null)
            r.setType(dto.getRestaurantType());
        if (dto.getImageId() != null) {
            r.setImageId(imageStorageService.storeImageIfBase64(dto.getImageId()));
        }
        if (dto.getCoverImageId() != null)
            r.setCoverImageId(imageStorageService.storeImageIfBase64(dto.getCoverImageId()));

        if (dto.getIsOpen() != null) {
            r.setIsOpen(dto.getIsOpen());
            r.setOperationalStatus(dto.getIsOpen() ? "OPEN" : "CLOSED");
        }

        if (dto.getWorkingHours() != null)
            r.setWorkingHours(dto.getWorkingHours());

        if (dto.getBusinessModel() != null)
            r.setBusinessModel(dto.getBusinessModel());

        // Update Owner details if provided
        User owner = r.getOwner();
        if (owner != null) {
            if (dto.getOwnerName() != null && !dto.getOwnerName().isBlank())
                owner.setName(dto.getOwnerName());
            if (dto.getMobileNumber() != null && !dto.getMobileNumber().isBlank())
                owner.setPhone(dto.getMobileNumber());
            userRepository.save(owner);
        }

        return mapToResponseDTO(restaurantRepository.save(r), List.of());
    }

    /** SECTION 2: Update Address (Separate Table) */
    @Transactional
    @CacheEvict(value = "restaurants", allEntries = true)
    public RestaurantResponseDTO updateAddress(String restaurantId, RestaurantProfileUpdateDTO dto) {
        Restaurant r = restaurantRepository.findByIdWithDetails(restaurantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        RestaurantAddress addr = r.getAddress();
        if (addr == null) {
            addr = new RestaurantAddress();
            addr.setRestaurant(r);
            r.setAddress(addr);
        }

        if (dto.getAddressLine1() != null)
            addr.setAddressLine1(dto.getAddressLine1());
        if (dto.getAddressLine2() != null)
            addr.setAddressLine2(dto.getAddressLine2());
        if (dto.getCity() != null)
            addr.setCity(dto.getCity());
        if (dto.getState() != null)
            addr.setState(dto.getState());
        if (dto.getPostalCode() != null)
            addr.setPostalCode(dto.getPostalCode());
        if (dto.getCountry() != null)
            addr.setCountry(dto.getCountry());
        if (dto.getLatitude() != null)
            addr.setLatitude(dto.getLatitude());
        if (dto.getLongitude() != null)
            addr.setLongitude(dto.getLongitude());

        if (addr.getLatitude() == null || addr.getLongitude() == null) {
            double[] coords = DataMigrationService.resolveCityCoordinates(addr.getCity(),
                    r.getId() != null ? r.getId().hashCode() : 0);
            addr.setLatitude(coords[0]);
            addr.setLongitude(coords[1]);
        }

        addressRepository.save(addr);
        return mapToResponseDTO(r, List.of());
    }

    /** SECTION 3: Update Legal / Banking (Separate Table) */
    @Transactional
    @CacheEvict(value = "restaurants", allEntries = true)
    public RestaurantResponseDTO updateLegalProfile(String restaurantId, RestaurantProfileUpdateDTO dto) {
        Restaurant r = restaurantRepository.findByIdWithDetails(restaurantId)
                .orElseThrow(() -> new RuntimeException("Restaurant not found"));

        RestaurantLegalProfile legal = r.getLegalProfile();
        if (legal == null) {
            legal = new RestaurantLegalProfile();
            legal.setRestaurant(r);
            r.setLegalProfile(legal);
        }

        legal.setLegalBusinessName(dto.getLegalBusinessName());
        legal.setGstNumber(dto.getGstNumber());
        legal.setPanNumber(dto.getPanNumber());
        legal.setFssaiLicenseNumber(dto.getFssaiLicenseNumber());
        legal.setBusinessType(dto.getBusinessType());
        legal.setBankAccountHolderName(dto.getBankAccountHolderName());
        legal.setBankAccountNumber(dto.getBankAccountNumber());
        legal.setBankIFSC(dto.getBankIFSC());
        legal.setBankName(dto.getBankName());

        if (dto.getFssaiExpiryDate() != null && !dto.getFssaiExpiryDate().isBlank()) {
            legal.setFssaiExpiryDate(LocalDate.parse(dto.getFssaiExpiryDate()));
        }
        if (dto.getFssaiDocumentUrl() != null) {
            legal.setFssaiDocumentUrl(imageStorageService.storeImageIfBase64(dto.getFssaiDocumentUrl()));
        }

        try {
            legalProfileRepository.save(legal);
        } catch (Exception e) {
            System.err.println("CRITICAL: Failed to save legal profile for restaurant " + restaurantId + ". Error: "
                    + e.getMessage());
            e.printStackTrace();
            throw e;
        }
        return mapToResponseDTO(r, List.of());
    }

    // ── Register (partner onboarding) ─────────────────────────────────────
    @Transactional
    @CacheEvict(value = "restaurants", allEntries = true)
    public RestaurantResponseDTO registerRestaurant(RestaurantCreateRequestDTO dto) {
        User owner = userRepository.findById(dto.getOwnerId())
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setId(dto.getOwnerId());
                    newUser.setName(dto.getName() + " Partner");
                    newUser.setEmail(dto.getOwnerId() + "@eathub.com");
                    newUser.setPassword("default_pass");
                    newUser.setRole(UserRole.RESTAURANT);
                    return userRepository.saveAndFlush(newUser);
                });

        Restaurant r = new Restaurant();
        r.setName(dto.getName());
        r.setDescription(dto.getDescription());
        r.setCuisineType(dto.getCuisineType());
        r.setSlug(dto.getSlug());
        r.setOwner(owner);
        r.setType(dto.getRestaurantType() != null ? dto.getRestaurantType() : "General");
        r.setRating(4.0);
        r.setReviewsCount(0);
        r.setIsOpen(true);
        r.setOperationalStatus("OPEN");

        // Set Address
        RestaurantAddress addr = new RestaurantAddress();
        addr.setAddressLine1(dto.getAddressLine1());
        addr.setCity(dto.getCity());
        addr.setState(dto.getState());
        addr.setPostalCode(dto.getPincode());
        addr.setCountry("India");
        addr.setRestaurant(r);
        r.setAddress(addr);

        // Set Legal
        RestaurantLegalProfile legal = new RestaurantLegalProfile();
        legal.setGstNumber(dto.getGstNumber());
        legal.setBankAccountNumber(dto.getBankAccountNumber());
        legal.setLegalBusinessName(dto.getName());
        legal.setRestaurant(r);
        r.setLegalProfile(legal);

        return mapToResponseDTO(restaurantRepository.save(r));
    }

    public RestaurantResponseDTO mapSummaryToDTO(RestaurantSummaryProjection s) {
        RestaurantResponseDTO dto = new RestaurantResponseDTO();
        dto.setId(s.id());
        dto.setOwnerId(s.ownerId());
        dto.setName(s.name());
        dto.setDescription(s.description());
        dto.setCuisineType(s.cuisine());
        dto.setRestaurantType(s.type());
        dto.setSlug(s.slug());
        dto.setRating(s.rating());
        dto.setReviewsCount(s.reviewsCount());
        dto.setIsOpen(s.isOpen());
        dto.setWorkingHours(s.workingHours());
        dto.setBusinessModel(s.businessModel());
        dto.setDeliveryTime(s.avgDeliveryTime());
        dto.setDeliveryFee(s.baseDeliveryFee());
        dto.setImageId(s.imageId());
        dto.setCoverImageId(s.coverImageId());
        dto.setAddressLine1(s.addressLine1());
        dto.setAddressLine2(s.addressLine2());
        dto.setCity(s.city());
        dto.setState(s.state());
        dto.setPostalCode(s.postalCode());
        dto.setCountry(s.country());
        dto.setLatitude(s.latitude());
        dto.setLongitude(s.longitude());
        return dto;
    }

    public RestaurantResponseDTO mapSummaryEntityToDTO(Restaurant r) {
        RestaurantResponseDTO dto = new RestaurantResponseDTO();
        dto.setId(r.getId());
        dto.setName(r.getName());
        dto.setDescription(r.getDescription());
        dto.setCuisineType(r.getCuisine());
        dto.setRestaurantType(r.getType());
        dto.setSlug(r.getSlug());
        dto.setRating(r.getRating());
        dto.setReviewsCount(r.getReviewsCount());
        dto.setIsOpen(r.getIsOpen());
        dto.setWorkingHours(r.getWorkingHours());
        dto.setImageId(r.getImageId());
        dto.setCoverImageId(r.getCoverImageId());
        dto.setBusinessModel(r.getBusinessModel());
        dto.setDeliveryTime(r.getAvgDeliveryTime());
        dto.setDeliveryFee(r.getBaseDeliveryFee());
        if (r.getOwner() != null) {
            dto.setOwnerId(r.getOwner().getId());
        }
        if (r.getAddress() != null) {
            RestaurantAddress addr = r.getAddress();
            dto.setAddressLine1(addr.getAddressLine1());
            dto.setAddressLine2(addr.getAddressLine2());
            dto.setCity(addr.getCity());
            dto.setState(addr.getState());
            dto.setPostalCode(addr.getPostalCode());
            dto.setCountry(addr.getCountry());
            dto.setLatitude(addr.getLatitude());
            dto.setLongitude(addr.getLongitude());
        }
        return dto;
    }

    // ── Map entity → DTO (flattens for frontend) ──────────────────────────
    public RestaurantResponseDTO mapToResponseDTO(Restaurant r) {
        return mapToResponseDTO(r, r.getMenuCategories() != null ? List.copyOf(r.getMenuCategories()) : null);
    }

    public RestaurantResponseDTO mapToResponseDTO(Restaurant r, List<MenuCategory> categories) {
        RestaurantResponseDTO dto = new RestaurantResponseDTO();
        dto.setId(r.getId());
        dto.setName(r.getName());
        dto.setDescription(r.getDescription());
        dto.setCuisineType(r.getCuisine());
        dto.setRestaurantType(r.getType());
        dto.setSlug(r.getSlug());
        dto.setRating(r.getRating());
        dto.setReviewsCount(r.getReviewsCount());
        dto.setIsOpen(r.getIsOpen());
        dto.setWorkingHours(r.getWorkingHours());
        dto.setImageId(r.getImageId());
        dto.setCoverImageId(r.getCoverImageId());
        dto.setBusinessModel(r.getBusinessModel());
        dto.setDeliveryTime(r.getAvgDeliveryTime());
        dto.setDeliveryFee(r.getBaseDeliveryFee());

        User owner = r.getOwner();
        if (owner != null) {
            dto.setOwnerId(owner.getId());
            dto.setOwnerName(owner.getName());
            dto.setMobileNumber(owner.getPhone());
        }

        RestaurantAddress addr = r.getAddress();
        if (addr != null) {
            dto.setAddressLine1(addr.getAddressLine1());
            dto.setAddressLine2(addr.getAddressLine2());
            dto.setCity(addr.getCity());
            dto.setState(addr.getState());
            dto.setPostalCode(addr.getPostalCode());
            dto.setCountry(addr.getCountry());
            dto.setLatitude(addr.getLatitude());
            dto.setLongitude(addr.getLongitude());
        }

        RestaurantLegalProfile legal = r.getLegalProfile();
        if (legal != null) {
            dto.setLegalBusinessName(legal.getLegalBusinessName());
            dto.setGstNumber(legal.getGstNumber());
            dto.setPanNumber(legal.getPanNumber());
            dto.setFssaiLicenseNumber(legal.getFssaiLicenseNumber());
            dto.setBusinessType(legal.getBusinessType());
            dto.setBankAccountHolderName(legal.getBankAccountHolderName());
            dto.setBankAccountNumber(legal.getBankAccountNumber());
            dto.setBankIFSC(legal.getBankIFSC());
            dto.setBankName(legal.getBankName());
            if (legal.getFssaiExpiryDate() != null) {
                dto.setFssaiExpiryDate(legal.getFssaiExpiryDate().toString());
            }
            dto.setFssaiDocumentUrl(legal.getFssaiDocumentUrl());
        }

        if (categories != null) {
            dto.setMenuCategories(categories.stream()
                    .map(this::mapCategoryToDTO)
                    .collect(Collectors.toList()));
        }

        return dto;
    }

    private MenuCategoryDTO mapCategoryToDTO(MenuCategory cat) {
        return MenuCategoryDTO.builder()
                .id(cat.getId())
                .title(cat.getTitle())
                .items(cat.getItems() != null ? cat.getItems().stream()
                        .filter(i -> i.getStatus() == null || !"Out of Stock".equalsIgnoreCase(i.getStatus().trim()))
                        .map(this::mapToMenuItemDTO)
                        .collect(Collectors.toList()) : List.of())
                .build();
    }

    @Transactional
    @CacheEvict(value = "restaurants", allEntries = true)
    public com.eathub.common.dto.MenuItemDTO addDish(String restaurantId, MenuItemRequestDTO dto) {
        try {
            Restaurant restaurant = restaurantRepository.findById(restaurantId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Restaurant ID " + restaurantId + " not found"));

            MenuCategory category;
            if (dto.getCategoryId() != null && !dto.getCategoryId().isEmpty()) {
                category = menuCategoryRepository.findById(dto.getCategoryId())
                        .orElseThrow(() -> new RuntimeException("Category ID " + dto.getCategoryId() + " missing"));
            } else if (dto.getCategoryName() != null && !dto.getCategoryName().isEmpty()) {
                category = menuCategoryRepository
                        .findByRestaurant_IdAndTitleIgnoreCase(restaurantId, dto.getCategoryName())
                        .orElseGet(() -> {
                            MenuCategory newCat = MenuCategory.builder()
                                    .title(dto.getCategoryName())
                                    .restaurant(restaurant)
                                    .build();
                            return menuCategoryRepository.save(newCat);
                        });
            } else {
                throw new RuntimeException("Category ID or Name must be provided");
            }

            MenuItem newItem = MenuItem.builder()
                    .name(dto.getName())
                    .description(dto.getDescription())
                    .price(dto.getPrice())
                    .category(category)
                    .restaurant(restaurant)
                    .status(dto.getStatus() != null ? dto.getStatus() : "Available")
                    .isSpecial(dto.getIsSpecial() != null ? dto.getIsSpecial() : false)
                    .imageId(imageStorageService.storeImageIfBase64(dto.getImageUrl()))
                    .build();

            return mapToMenuItemDTO(menuItemRepository.save(newItem));
        } catch (Exception e) {
            throw e;
        }
    }

    private com.eathub.common.dto.MenuItemDTO mapToMenuItemDTO(MenuItem item) {
        com.eathub.common.dto.MenuItemDTO.MenuItemDTOBuilder builder = com.eathub.common.dto.MenuItemDTO.builder()
                .id(item.getId())
                .name(item.getName())
                .description(item.getDescription())
                .price(item.getPrice())
                .status(item.getStatus())
                .isSpecial(item.getIsSpecial())
                .imageId(item.getImageId())
                .category(item.getCategory() != null ? item.getCategory().getTitle() : "General");

        if (item.getOffer() != null) {
            Offer offer = item.getOffer();
            builder.isOnOffer(offer.getIsActive());
            builder.offerType(offer.getType());
            builder.offerValue(offer.getValue());
            builder.offerDescription(offer.getDescription());
            builder.offerStartDate(offer.getStartDate() != null ? offer.getStartDate().toString() : null);
            builder.offerEndDate(offer.getEndDate() != null ? offer.getEndDate().toString() : null);
            builder.offerStartTime(offer.getStartTime() != null ? offer.getStartTime().toString() : null);
            builder.offerEndTime(offer.getEndTime() != null ? offer.getEndTime().toString() : null);
            builder.offerMetaData(offer.getMetaData());
        } else {
            builder.isOnOffer(false);
        }

        return builder.build();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboardOverview(String id) {
        List<Order> orders = orderRepository.findTop50ByRestaurant_IdOrderByOrderPlacedAtDesc(id);
        double totalRevenue = orders.stream()
                .filter(o -> !"Cancelled".equalsIgnoreCase(o.getCurrentStatusId()))
                .mapToDouble(o -> o.getTotalAmount() != null ? o.getTotalAmount() : 0.0)
                .sum();
        long pendingOrders = orders.stream()
                .filter(o -> "Confirmed".equalsIgnoreCase(o.getCurrentStatusId())
                        || "Pending Approval".equalsIgnoreCase(o.getCurrentStatusId()))
                .count();
        long deliveredOrders = orders.stream()
                .filter(o -> "Delivered".equalsIgnoreCase(o.getCurrentStatusId()))
                .count();
        return Map.of(
                "status", "active",
                "totalOrders", orders.size(),
                "totalRevenue", totalRevenue,
                "pendingOrders", pendingOrders,
                "deliveredOrders", deliveredOrders
        );
    }

}