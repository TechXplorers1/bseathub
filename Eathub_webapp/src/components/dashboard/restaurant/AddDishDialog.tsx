'use client';

import * as React from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, FolderOpen, Image as ImageIcon, X } from 'lucide-react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CategorySelectField } from '@/components/dashboard/CategorySelectField';

const CATEGORIES = [
  "American", "Asian", "BBQ", "Bakery", "Banh Mi", "Bowls", "Bread", "Breakfast",
  "Brunch", "Bubble Tea", "Burgers", "Burritos", "Cafe", "Chicken", "Chinese",
  "Coffee", "Comfort Food", "Cookies", "Curry", "Deli", "Desserts", "Drinks",
  "Dumplings", "Enchiladas", "Fajitas", "Fast Food", "Fine Dining", "Gourmet",
  "Greek", "Grill", "Grilled Cheese", "Halal", "Healthy", "Homemade", "Indian",
  "Italian", "Japanese", "Korean", "Lunch", "Margaritas", "Mediterranean",
  "Mexican", "Middle Eastern", "Mughlai", "Noodle", "Noodles", "Pakistani",
  "Pancakes", "Pasta", "Pho", "Pizza", "Ramen", "Salads", "Sandwiches",
  "Seafood", "Smoothies", "Soup", "Spicy", "Steak", "Street Food", "Sushi",
  "Sweets", "Tacos", "Tex-Mex", "Thai", "Vegan", "Vegetarian", "Vietnamese",
  "Waffles", "Wings"
];

const dishSchema = z.object({
  name: z.string().min(3, 'Dish name must be at least 3 characters long.'),
  description: z.string().min(10, 'Description must be at least 10 characters long.'),
  price: z.coerce.number().min(0.01, 'Price must be a positive number.'),
  category: z.string().trim().min(1, 'Category is required.'),
  imageUrl: z.string().optional(),
  isSpecial: z.boolean().default(false),
  status: z.enum(['Available', 'Out of Stock']).default('Available'),
});

export type DishFormValues = z.infer<typeof dishSchema>;

const EMPTY_DISH_VALUES: DishFormValues = {
  name: '',
  description: '',
  price: 0,
  category: '',
  imageUrl: '',
  isSpecial: false,
  status: 'Available',
};


interface AddDishDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDish: (data: DishFormValues) => void;
  defaultValues?: DishFormValues;
  existingCategories?: string[];
}

export function AddDishDialog({ isOpen, onClose, onAddDish, defaultValues, existingCategories = [] }: AddDishDialogProps) {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);

  const clearFileInputs = React.useCallback(() => {
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  }, []);

  const form = useForm<DishFormValues>({
    resolver: zodResolver(dishSchema),
    defaultValues: defaultValues || EMPTY_DISH_VALUES,
  });
  const [imagePreview, setImagePreview] = React.useState<string | null>(defaultValues?.imageUrl || null);

  React.useEffect(() => {
    if (isOpen) {
      const nextValues = defaultValues ? { ...EMPTY_DISH_VALUES, ...defaultValues } : EMPTY_DISH_VALUES;
      form.reset(nextValues);
      setImagePreview(nextValues.imageUrl || null);
    } else {
      form.reset(EMPTY_DISH_VALUES);
      setImagePreview(null);
    }
    clearFileInputs();
  }, [isOpen, defaultValues, form, clearFileInputs]);

  // Inside AddDishDialog.tsx
  const handleFormSubmit = async (data: DishFormValues) => {

    try {
      // This calls the function passed from page.tsx
      await onAddDish(data);

      toast({
        title: 'Success!',
        description: `${data.name} has been saved to the database.`,
      });
      form.reset(EMPTY_DISH_VALUES);
      setImagePreview(null);
      clearFileInputs();
      onClose();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error?.message || "Could not save the dish. Please try again.",
      });
    }
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Please select an image smaller than 1MB.",
        });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setImagePreview(base64String);
        form.setValue('imageUrl', base64String);
      };
      reader.readAsDataURL(file);
    }
  };
  const removeImage = () => {
    setImagePreview(null);
    form.setValue('imageUrl', '');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px] p-0 flex flex-col h-[90vh] max-h-[850px]">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="text-2xl font-bold">
            {defaultValues ? 'Edit Dish' : 'Add a New Dish'}
          </DialogTitle>
          <DialogDescription>
            {defaultValues
              ? 'Update the details for this menu item.'
              : 'Fill in the details below to add a new item to your menu.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          {/* We use flex-1 and min-h-0 to force the form to stay within the dialog bounds */}
          <form
            onSubmit={form.handleSubmit(handleFormSubmit, (errors) => {
              // If the button "does nothing," check your Inspect > Console!

              toast({
                variant: "destructive",
                title: "Check Form Fields",
                description: "Please fix the errors in the form before submitting.",
              });
            })}
            className="flex flex-col flex-1 min-h-0"
          >
            <ScrollArea className="flex-1 px-6">
              <div className="space-y-6 py-6">

                {/* 1. Dish Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-orange-600 font-semibold">Dish Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Spicy Ramen" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 2. Price and Category */}
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-orange-600 font-semibold">Price ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <CategorySelectField
                        value={field.value}
                        onChange={field.onChange}
                        categories={CATEGORIES}
                        existingCategories={existingCategories}
                        isOpen={isOpen}
                        labelClassName="text-orange-600 font-semibold"
                        scrollDropdown
                      />
                    )}
                  />
                </div>

                {/* 3. Image Upload */}
                <div className="space-y-3">
                  <FormLabel className="font-semibold text-orange-600">Dish Image</FormLabel>
                  <div className="flex flex-col gap-4">
                    {imagePreview ? (
                      <div className="relative aspect-video w-full rounded-xl overflow-hidden border-2 border-orange-100 shadow-inner group">
                        <Image
                          src={imagePreview}
                          alt="Dish preview"
                          fill
                          className="object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="rounded-full bg-white/90 hover:bg-white"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            Change
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="rounded-full"
                            onClick={removeImage}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          ref={fileInputRef}
                          onChange={handleFileChange}
                        />
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          ref={cameraInputRef}
                          onChange={handleFileChange}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 gap-2 h-20 border-dashed border-2 hover:border-orange-300 hover:bg-orange-50/50 transition-all duration-200"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <FolderOpen className="h-5 w-5 text-orange-500" />
                            <span className="text-xs font-medium">Upload Image</span>
                          </div>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 gap-2 h-20 border-dashed border-2 hover:border-orange-300 hover:bg-orange-50/50 transition-all duration-200"
                          onClick={() => cameraInputRef.current?.click()}
                        >
                          <div className="flex flex-col items-center gap-1">
                            <Camera className="h-5 w-5 text-orange-500" />
                            <span className="text-xs font-medium">Take Photo</span>
                          </div>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-semibold">Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe ingredients, taste, and size..."
                          className="min-h-[100px] resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 5. Item Settings (SPECIAL AND AVAILABILITY) */}
                <div className="space-y-4 pt-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Item Settings</h4>

                  <FormField
                    control={form.control}
                    name="isSpecial"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                        <div className="space-y-0.5">
                          <FormLabel className="text-sm font-semibold">Special Item</FormLabel>
                          <p className="text-[12px] text-muted-foreground">Feature this on your menu</p>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm bg-slate-50/50">
                        <div className="space-y-0.5">
                          <FormLabel className="text-sm font-semibold">Availability</FormLabel>
                          <p className="text-[12px] text-muted-foreground">Current stock status</p>
                        </div>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger className="w-[130px] h-9 bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Available">Available</SelectItem>
                              <SelectItem value="Out of Stock">Out of Stock</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
                </div>
            </ScrollArea>

            <DialogFooter className="p-6 border-t bg-white">
              <DialogClose asChild>
                <Button type="button" variant="outline">Cancel</Button>
              </DialogClose>
              <Button type="submit" className="bg-orange-600 hover:bg-orange-700">
                {defaultValues ? 'Update Dish' : 'Add Dish'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}