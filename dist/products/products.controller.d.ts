import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
export declare class ProductsController {
    private readonly productsService;
    constructor(productsService: ProductsService);
    private normalizePersonalization;
    create(createProductDto: CreateProductDto, files: {
        primaryImage?: Express.Multer.File[];
        galleryImages?: Express.Multer.File[];
        personalizationImages?: Express.Multer.File[];
    }): Promise<{
        success: boolean;
        message: string;
        data: import("mongoose").Document<unknown, {}, import("./schemas/product.schema").ProductDocument, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/product.schema").Product & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        } & {
            id: string;
        };
    }>;
    addGalleryImages(id: string, galleryImages: Express.Multer.File[]): Promise<{
        success: boolean;
        message: string;
        data: (import("mongoose").Document<unknown, {}, import("./schemas/product.schema").ProductDocument, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/product.schema").Product & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        } & {
            id: string;
        }) | null;
    }>;
    findAll(page?: string, limit?: string, search?: string, category?: string, status?: string, minPrice?: string, maxPrice?: string): Promise<{
        success: boolean;
        message: string;
        data: {
            products: {
                status: "In Stock" | "Low Stock" | "Out of Stock";
                productName: string;
                productNameKey: string;
                productId: string;
                stock: number;
                price: number;
                imagecount: number;
                manufactureCost: number;
                isActive: boolean;
                description: string;
                personalization: Array<{
                    label: string;
                    image: {
                        secure_url: string;
                        public_id: string;
                    } | null;
                }>;
                primaryImage: {
                    secure_url: string;
                    public_id: string;
                } | null;
                galleryImages: Array<{
                    secure_url: string;
                    public_id: string;
                }>;
                stockHistory: Array<{
                    previousStock: number;
                    newStock: number;
                    changedBy: string;
                    changedAt: Date;
                }>;
                createdAt: Date;
                updatedAt: Date;
                _id: import("mongoose").Types.ObjectId;
                $locals: Record<string, unknown>;
                $op: "save" | "validate" | "remove" | null;
                $where: Record<string, unknown>;
                baseModelName?: string;
                collection: import("mongoose").Collection;
                db: import("mongoose").Connection;
                errors?: import("mongoose").Error.ValidationError;
                isNew: boolean;
                schema: import("mongoose").Schema;
                __v: number;
            }[];
            pagination: {
                page: number;
                limit: number;
                total: number;
                pages: number;
            };
        };
    }>;
    getStockLog(id: string): Promise<{
        success: boolean;
        message: string;
        data: {
            previousStock: number;
            newStock: number;
            changedBy: string;
            changedAt: Date;
        }[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        message: string;
        data: {
            status: "In Stock" | "Low Stock" | "Out of Stock";
            productName: string;
            productNameKey: string;
            productId: string;
            stock: number;
            price: number;
            imagecount: number;
            manufactureCost: number;
            isActive: boolean;
            description: string;
            personalization: Array<{
                label: string;
                image: {
                    secure_url: string;
                    public_id: string;
                } | null;
            }>;
            primaryImage: {
                secure_url: string;
                public_id: string;
            } | null;
            galleryImages: Array<{
                secure_url: string;
                public_id: string;
            }>;
            stockHistory: Array<{
                previousStock: number;
                newStock: number;
                changedBy: string;
                changedAt: Date;
            }>;
            createdAt: Date;
            updatedAt: Date;
            _id: import("mongoose").Types.ObjectId;
            $locals: Record<string, unknown>;
            $op: "save" | "validate" | "remove" | null;
            $where: Record<string, unknown>;
            baseModelName?: string;
            collection: import("mongoose").Collection;
            db: import("mongoose").Connection;
            errors?: import("mongoose").Error.ValidationError;
            isNew: boolean;
            schema: import("mongoose").Schema;
            __v: number;
        };
    }>;
    update(id: string, updateProductDto: UpdateProductDto, files: {
        primaryImage?: Express.Multer.File[];
        personalizationImages?: Express.Multer.File[];
    }): Promise<{
        success: boolean;
        message: string;
        data: (import("mongoose").Document<unknown, {}, import("./schemas/product.schema").ProductDocument, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/product.schema").Product & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        } & {
            id: string;
        }) | null;
    }>;
    delete(id: string): Promise<{
        success: boolean;
        message: string;
        data: {
            deletedId: string;
        };
    }>;
    deleteImage(productId: string, publicId: string): Promise<{
        success: boolean;
        message: string;
        data: import("mongoose").Document<unknown, {}, import("./schemas/product.schema").ProductDocument, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/product.schema").Product & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
            _id: import("mongoose").Types.ObjectId;
        }> & {
            __v: number;
        } & {
            id: string;
        };
    }>;
}
