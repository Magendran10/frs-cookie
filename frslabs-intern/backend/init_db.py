# Import the engine and Base from your database configuration file
from database import engine, Base

# IMPORTANT: You must import all your models here so that SQLAlchemy's Base
# knows about them before trying to create the tables.
import models

if __name__ == "__main__":
    print("--- WARNING: This will delete all existing data in your tables. ---")
    
    # Drop all tables that are part of the Base metadata
    print("Dropping all database tables...")
    Base.metadata.drop_all(bind=engine)
    
    # Create all tables that are part of the Base metadata
    print("Creating all database tables...")
    Base.metadata.create_all(bind=engine)
    
    print("✓ Database tables created successfully!")