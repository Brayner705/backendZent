import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

export const connectDB = async () => {
    try{
        const conn = await mongoose.connect(process.env.MONGO_URL)

        console.log(`MongoDB is connected: ${conn.connection.host}`);

        console.log("MongoDB connected successfully");
    } catch (error) {
        if(error.code == "ETIMEOUT"){
            console.error("Se ha tardado mucho en hacer la conexion, por favor verifica tu conexion a internet.")
        }
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    }
}

