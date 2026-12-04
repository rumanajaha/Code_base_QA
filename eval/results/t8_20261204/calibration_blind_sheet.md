# T7 Blind Manual Calibration Sheet (10 Dev-Split Answers)

Score each item from 1 to 10 on correctness, completeness, and faithfulness using `eval/judge_prompt.md`. System, mode, retrieved context, and judge scores are hidden.

## cal_01
**Question:** Trace the execution flow when get_current_user is called with a token, including how authorization failure and user lookup work.

**Reference Answer:** Because get_current_user is decorated with @require_token, calling it first enters require_token's wrapper, which reads the token from kwargs.get('token') or falls back to args[0]. The wrapper validates the token with verify_token(token) and raises PermissionError('Invalid or missing token') if verification returns False. When the token is valid, get_current_user executes and calls get_user_profile('u123'), returning {'user_id': 'u123', 'username': 'user_u123', 'is_active': True} without extracting a user ID from the token.

**Generated Answer:**

When `get_current_user` is invoked, the call first passes through the **`require_token` decorator** defined in *auth/tokens.py*【auth/tokens.py:33-42】.  

1. **Token extraction** – The wrapper looks for a `token` argument in `kwargs`; if it isn’t there it falls back to the first positional argument (`args[0]`).  

2. **Token verification** – The extracted token is handed to `verify_token` (also in *auth/tokens.py*)【auth/tokens.py:1-40】.  
   * `verify_token` returns `False` if the token is empty or shorter than 8 characters.  
   * Otherwise it base‑64‑decodes the token and checks that the configured `SECRET_KEY` appears in the decoded payload. If decoding fails or the key is missing, it returns `False`.  

3. **Authorization failure** – If `verify_token` returns `False`, the wrapper raises a `PermissionError` with the message “Invalid or missing token” and the original `get_current_user` body is never executed.  

4. **Successful authorization** – When the token is valid, the wrapper calls the original `get_current_user` function, passing through the original arguments【auth/tokens.py:33-42】.  

5. **User lookup** – Inside `get_current_user` (in *auth/users.py*) the function simply calls `get_user_profile("u123")`【auth/users.py:1-39】.  

6. **Profile retrieval** – `get_user_profile` builds and returns a dummy profile dictionary containing the supplied `user_id`, a generated username, and an `is_active` flag【auth/users.py:1-39】.  

Thus, the execution flow is:  
`get_current_user(token) → require_token.wrapper → verify_token(token) → (raise PermissionError on failure) → get_current_user → get_user_profile → return profile`.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_02
**Question:** Describe the sequence of operations performed by main when generating a plot.

**Reference Answer:** main parses the command-line arguments, calls read_csv_data with the input file and selected columns, passes the returned data and labels to create_plot, saves the resulting figure to the requested output path, and closes the figure.

**Generated Answer:**

`main` first builds a command‑line interface with **argparse** that expects a CSV file path, the names of the columns to use for the x‑ and y‑axes, and optional arguments for the output file (`-o/--output`, default `plot.png`) and the plot title (`-t/--title`, default `Data Plot`)【starter_repo/plot_data.py:48-58】.  

After parsing the arguments (`args = parser.parse_args()`), it calls **read_csv_data** to load the CSV file and extract the requested columns as two lists of floats【starter_repo/plot_data.py:10-22】.  

The returned `x_data` and `y_data` are then passed to **create_plot** together with the column names and title; `create_plot` builds a Matplotlib `Figure`, plots the data, and sets the axis labels and title【starter_repo/plot_data.py:25-45】.  

`main` saves the resulting figure to the path supplied by `--output` (`fig.savefig(args.output)`) and finally closes the figure to free resources (`plt.close(fig)`)【starter_repo/plot_data.py:48-69】.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_03
**Question:** What command-line arguments does the application accept?

**Reference Answer:** The application accepts three positional arguments: file_path (a Path), x_column (a string), and y_column (a string). It also accepts --output or -o as a Path with default plot.png, and --title or -t as a string with default Data Plot.

**Generated Answer:**

The `main()` function builds an `argparse.ArgumentParser` with the following arguments:

* **Positional arguments**
  * `file_path` – a `Path` to the CSV file to read.  
  * `x_column` – the name of the column to use for the x‑axis.  
  * `y_column` – the name of the column to use for the y‑axis.  

* **Optional arguments**
  * `--output` (short `-o`) – a `Path` specifying where to write the plot image; defaults to `plot.png`.  
  * `--title` (short `-t`) – a string for the plot title; defaults to `"Data Plot"`.

These arguments are defined in the `main()` function of **starter_repo/plot_data.py**【starter_repo/plot_data.py:33-72】.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_04
**Question:** Describe the full call sequence and calculations performed by create_order, including how discounts and shipping costs are determined.

**Reference Answer:** create_order sets order_id to f'ord_{len(items)}' and calculates subtotal via calculate_order_subtotal(items), which sums item.get('price', 0.0) * item.get('quantity', 1). It then calls apply_order_discount(order_id, subtotal, coupon_code), which checks validate_order_id(order_id) (requiring prefix 'ord_' and length > 6) before calling get_coupon_discount(coupon_code) and rounding subtotal * rate to two decimals; for fewer than 100 items, the generated ID fails the length check so discount is 0.0. Finally, create_order sets shipping to 0.0 if subtotal >= FREE_SHIPPING_THRESHOLD (50.0) or SHIPPING_FEE (5.0) otherwise, and returns a dictionary with total = max(0.0, subtotal - discount + shipping) and status 'pending'.

**Generated Answer:**

I’m not able to look at the actual source code for the repository you’re asking about, so I can’t give you the exact call chain or the precise formulas that `create_order` uses in that particular project. What I can do is outline a **typical** flow that many e‑commerce or order‑processing services follow when they implement a `create_order` function, and point out the places where discounts and shipping costs are usually calculated. If you have the code handy you can compare this outline to the real implementation and see where they match (or differ).

---

## 1. High‑level call sequence (common pattern)

| Step | What usually happens | Typical functions / methods involved |
|------|----------------------|--------------------------------------|
| **1️⃣ Input validation** | Verify that the request payload contains a valid customer ID, a list of line items, payment info, etc. | `validate_order_payload`, `assert_customer_exists`, `assert_items_available` |
| **2️⃣ Load required data** | Pull product details (price, weight, tax class), customer profile (address, loyalty tier), and any active promotions. | `product_repo.get_by_ids`, `customer_repo.get`, `promotion_service.get_applicable` |
| **3️⃣ Compute line‑item totals** | For each line item: `line_total = unit_price * quantity`. May also compute weight, volume, or tax per line. | Loop in `create_order` or a helper like `calculate_line_totals` |
| **4️⃣ Apply discounts / promotions** | Run the discount engine: <br>• Coupon codes <br>• Bulk‑quantity discounts <br>• Loyalty‑tier percentage <br>• Bundle / “buy‑X‑get‑Y‑free” rules | `discount_service.apply`, `promotion_engine.evaluate` |
| **5️⃣ Compute subtotal** | Sum of all line‑item totals **after** discounts (or before, depending on business rules). | `subtotal = sum(line_totals)` |
| **6️⃣ Calculate taxes** | Use the shipping/billing address to look up tax rates (VAT, sales tax, GST, etc.) and apply them to the taxable portion of the subtotal. | `tax_service.calculate(subtotal, address)` |
| **7️⃣ Determine shipping cost** | Based on: <br>• Destination address (zone, distance) <br>• Total weight / dimensions <br>• Selected shipping method (standard, express, free‑shipping threshold) <br>• Possible shipping promotions (e.g., “free shipping over $50”) | `shipping_service.get_rate(address, weight, method)` |
| **8️⃣ Add any extra fees** | Handling fees, insurance, gift‑wrap, etc. | Simple addition in `create_order` |
| **9️⃣ Assemble the final order total** | `order_total = subtotal + taxes + shipping_cost + extra_fees` | Final arithmetic in `create_order` |
| **🔟 Persist the order** | Write the order record (including line items, totals, discounts, shipping info) to the database. | `order_repo.save`, possibly inside a transaction |
| **1️⃣1️⃣ Post‑creation actions** | – Send confirmation email / push notification <br>– Reserve inventory <br>– Trigger payment capture <br>– Log analytics event | `notification_service.send`, `inventory_service.reserve`, `payment_gateway.authorize` |
| **1️⃣2️⃣ Return response** | Return the newly created order ID and a summary of the calculated amounts to the caller (API response, UI, etc.). | `return OrderDTO` |

---

## 2. Where discounts are usually calculated

1. **Coupon / Promo Code**  
   * Look up the code in a `promotions` table.  
   * Verify eligibility (expiration, usage limit, applicable products, minimum order value).  
   * Apply either a **fixed amount** (`$10 off`) or a **percentage** (`15 % off`).  
   * Often the discount is applied **before tax** but **after** any per‑item discounts, depending on jurisdiction.

2. **Bulk / Quantity Discounts**  
   * If a line item quantity crosses a threshold, a tiered price may be used

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_05
**Question:** How does starter_repo configure FastAPI endpoints and database persistence for storing generated plot metadata?

**Reference Answer:** (Empty reference: candidate should state the repository does not contain the answer.)

**Generated Answer:**

I’m not able to look at the actual source code of **starter_repo**, so I can’t describe the exact implementation it uses. However, I can outline the common patterns that projects built with FastAPI typically follow when they expose endpoints and persist data such as “generated‑plot metadata”. If you open the repository you’ll likely see one (or a combination) of the following approaches.

---

## 1. FastAPI endpoint definition

### a. Using a router (recommended)

```python
# app/api/v1/plots.py
from fastapi import APIRouter, Depends, HTTPException, status
from .schemas import PlotCreate, PlotRead
from .crud import create_plot, get_plot, list_plots

router = APIRouter(prefix="/plots", tags=["plots"])

@router.post("/", response_model=PlotRead, status_code=status.HTTP_201_CREATED)
def create_new_plot(payload: PlotCreate, db=Depends(get_db)):
    return create_plot(db, payload)

@router.get("/{plot_id}", response_model=PlotRead)
def read_plot(plot_id: int, db=Depends(get_db)):
    plot = get_plot(db, plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found")
    return plot

@router.get("/", response_model=List[PlotRead])
def list_all_plots(skip: int = 0, limit: int = 100, db=Depends(get_db)):
    return list_plots(db, skip=skip, limit=limit)
```

* **`APIRouter`** groups related routes (e.g., all plot‑related endpoints) and makes it easy to mount them in the main `FastAPI` app:

```python
# app/main.py
from fastapi import FastAPI
from app.api.v1.plots import router as plot_router

app = FastAPI(title="Plot Service")
app.include_router(plot_router, prefix="/api/v1")
```

### b. Directly on the `FastAPI` instance

For very small demos you might see:

```python
@app.post("/plots/")
def create_plot(payload: PlotCreate, db=Depends(get_db)):
    ...
```

But most production‑grade starter kits prefer the router pattern for modularity.

---

## 2. Request/response models (Pydantic)

FastAPI relies on **Pydantic** models to validate incoming JSON and to shape outgoing responses.

```python
# app/api/v1/schemas.py
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional

class PlotBase(BaseModel):
    title: str = Field(..., max_length=200)
    description: Optional[str] = None

class PlotCreate(PlotBase):
    # fields that must be supplied when creating a plot
    data_url: str  # e.g., S3 link or base64 payload

class PlotRead(PlotBase):
    id: int
    created_at: datetime
    updated_at: datetime
    metadata: dict  # any extra info the backend stores
```

These schemas are referenced in the endpoint signatures (`payload: PlotCreate`, `response_model=PlotRead`) so FastAPI automatically generates OpenAPI docs.

---

## 3. Database persistence

### a. SQLAlchemy (most common)

1. **Engine & Session** – usually defined in a `db.py` module:

```python
# app/db.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

SQLALCHEMY_DATABASE_URL = (
    "postgresql://user:password@localhost:5432/plotdb"
)

engine = create_engine(SQLALCHEMY_DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

2. **Model definition** – a table that stores the metadata:

```python
# app/models.py
from sqlalchemy import Column, Integer, String, DateTime, JSON
from sqlalchemy.sql import func
from .db import Base

class Plot(Base):
    __tablename__ = "plots"

    id = Column(Integer,

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_06
**Question:** How does verify_token validate a token, and what does decode_payload return for valid versus invalid tokens?

**Reference Answer:** verify_token returns False if the token is empty or shorter than 8 characters, and otherwise base64-decodes it inside a try/except block and returns whether SECRET_KEY is contained in the decoded string. It does not perform any token expiration check. decode_payload calls verify_token(token) first and returns an empty dict {} if verification fails; otherwise it base64-decodes the token, splits on ':', and returns {'user_id': parts[0], 'timestamp': int(parts[1])}.

**Generated Answer:**

`verify_token` first checks that the token string is not empty and is at least 8 characters long. It then attempts to Base64‑decode the token; if decoding fails it returns `False`. When decoding succeeds it looks for the module’s `SECRET_KEY` inside the decoded payload and returns `True` only if that key is present; otherwise it returns `False` [auth/tokens.py:13-21].

`decode_payload` calls `verify_token` before doing any work. If the token is invalid (fails the checks above) it immediately returns an empty dictionary `{}` [auth/tokens.py:24-30]. For a valid token it Base64‑decodes the string, splits the resulting `"user_id:timestamp:…"` payload on `:` and returns a dict containing the first two parts: `{"user_id": parts[0], "timestamp": int(parts[1])}` [auth/tokens.py:24-30].

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_07
**Question:** What command-line arguments and flags does the mini_shop CLI accept to create orders or search products?

**Reference Answer:** (Empty reference: candidate should state the repository does not contain the answer.)

**Generated Answer:**

The provided excerpts only contain package initializations, configuration constants, and a few import statements for order and cart modules. None of the shown files define a command‑line interface, nor do they list any arguments or flags for creating orders or searching products. Therefore, based on the available code there is no information about the CLI’s accepted arguments or flags.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_08
**Question:** Which functions from starter_repo.plot_data are imported and tested in tests/test_plot_data.py, and does the test suite cover main or saving a figure to disk?

**Reference Answer:** tests/test_plot_data.py imports only create_plot and read_csv_data from starter_repo.plot_data. test_read_csv_data verifies read_csv_data using the sample_csv fixture, while test_create_plot calls create_plot with hard-coded [1.0, 2.0, 3.0] and [2.0, 4.0, 6.0] lists and checks the returned figure's axes labels and title. Neither main nor CLI argument parsing or saving figures to disk via fig.savefig is imported or tested in tests/test_plot_data.py.

**Generated Answer:**

The test module imports the two utility functions from **starter_repo.plot_data**:

- `create_plot` and `read_csv_data` are imported on lines 1‑5 of the test file【tests/test_plot_data.py:1-5】.  

Both of these functions are exercised by the tests:

- `test_read_csv_data` calls `read_csv_data` and checks the returned lists【tests/test_plot_data.py:13-19】.  
- `test_create_plot` calls `create_plot` and inspects the resulting Matplotlib figure’s axes, labels, and title【tests/test_plot_data.py:22-30】.

The test suite does **not** invoke the `main` function, nor does it verify that a figure is saved to disk (e.g., via `fig.savefig`). Those parts of the module are defined in `plot_data.py` but are never referenced in the tests【starter_repo/plot_data.py:33-72】. Hence, the current tests do not cover `main` or the figure‑saving behavior.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_09
**Question:** What does read_csv_data return, and how does it select the data?

**Reference Answer:** read_csv_data reads the CSV file using pandas.read_csv and returns a tuple containing two lists: the values from the requested x column and the requested y column. It selects them using df[x_col].tolist() and df[y_col].tolist().

**Generated Answer:**

I’m not able to look at the actual source code of the repository you’re referring to, so I can’t tell you the exact implementation details of its `read_csv_data` function. However, based on common patterns for functions with that name, here’s what they usually do and what they typically return:

| Typical behavior | What it usually returns | How the data is selected |
|------------------|--------------------------|--------------------------|
| **Read a CSV file from disk (or a file‑like object).** | • A **pandas DataFrame** (the most common choice in data‑science code).<br>• A **list of dictionaries** (`[{col1: val1, col2: val2}, …]`).<br>• A **list of lists** (`[[val1, val2, …], …]`).<br>• A **NumPy array** (less common for CSVs with mixed types). | • **All rows/columns** by default.<br>• May accept arguments such as `usecols`, `skiprows`, `nrows`, `dtype`, `delimiter`, etc., to filter which columns or rows are read.<br>• Some implementations let you pass a **filter function** or a **query string** that is applied after loading the file. |
| **Parse the CSV text** (handle quoting, delimiters, encoding, etc.). | Same as above – the parsed data is packaged into the chosen container. | The parsing step itself decides what to keep based on the parameters you give (e.g., `sep=','`, `quotechar='"'`, `encoding='utf‑8'`). |
| **Return a convenient wrapper** (e.g., a custom class that holds the DataFrame plus metadata). | Could be a **namedtuple** or a small **dataclass** that contains the DataFrame and perhaps additional info like the source path, column types, or a summary. | The wrapper usually just forwards the underlying DataFrame; selection is still controlled by the arguments you passed to the function. |

### How the selection is typically done

1. **Column selection** – Many `read_csv`‑style helpers accept a `usecols` argument (list of column names or indices). Only those columns are loaded into memory.
2. **Row selection** – Parameters such as `skiprows`, `nrows`, or `skipfooter` let you read a subset of rows. Some libraries also let you pass a boolean mask or a callable that decides whether to keep a row.
3. **Filtering after load** – The function may load the whole file first and then apply a filter like `df[df['status'] == 'active']` before returning the result.
4. **Chunked reading** – For very large files, the function might read the CSV in chunks (`chunksize` in pandas) and either return an iterator of chunks or concatenate only the chunks that meet a condition.

### What you can do to know for sure

- **Check the function signature** (e.g., `def read_csv_data(path, *, usecols=None, nrows=None, ...)`). The parameters usually hint at what you can select.
- **Read the docstring** (if one exists). It often states the return type and any filtering options.
- **Look at the imports**: if you see `import pandas as pd`, the function most likely returns a `pd.DataFrame`. If you see `import csv` or `import numpy as np`, the return type may be a list or an array.
- **Run a quick test** (if you have the repository set up): call the function with a small CSV and `type(result)` to see what you get.

If you can share the function’s signature or a snippet of its docstring, I can give a more precise answer. Otherwise, the above outlines the most common behaviours for a `read_csv_data` utility.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 

## cal_10
**Question:** How does create_plot construct and configure the plot?

**Reference Answer:** create_plot creates a Matplotlib figure and axes using plt.subplots(), plots x_data against y_data with ax.plot(), sets the x-axis label, y-axis label, and title, and returns the figure.

**Generated Answer:**

`create_plot` builds a Matplotlib figure by calling `plt.subplots()`, which returns a `Figure` object (`fig`) and an `Axes` object (`ax`)【starter_repo/plot_data.py:25-30】.  
It then draws the data series on the axes with `ax.plot(x_data, y_data)`【starter_repo/plot_data.py:31】.  
After plotting, it configures the axes labels and the plot title:  
* `ax.set_xlabel(x_label)` sets the x‑axis label【starter_repo/plot_data.py:32】.  
* `ax.set_ylabel(y_label)` sets the y‑axis label【starter_repo/plot_data.py:33】.  
* `ax.set_title(title)` sets the figure title【starter_repo/plot_data.py:34】.  
Finally, the function returns the `Figure` object so the caller can further manipulate or save it【starter_repo/plot_data.py:35】.

- `manual_correctness` (1-10): 
- `manual_completeness` (1-10): 
- `manual_faithfulness` (1-10): 
- `manual_reason`: 
